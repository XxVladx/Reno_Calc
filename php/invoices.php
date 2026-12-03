<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';
$method = requireMethod(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

if ($method === 'GET') {
    $id = positiveId($_GET['id'] ?? null);
    if ($id) {
        $q = $pdo->prepare('SELECT * FROM invoices WHERE id=? AND company_id=?'); $q->execute([$id,$companyId]); $invoice=$q->fetch();
        if (!$invoice) jsonResponse(['success'=>false,'message'=>'Invoice not found.'],404);
        $rows=$pdo->prepare('SELECT description, unit, quantity AS qty, unit_price AS price, line_total FROM invoice_items WHERE invoice_id=? ORDER BY sort_order,id'); $rows->execute([$id]); $invoice['rows']=$rows->fetchAll();
        $payments=$pdo->prepare('SELECT id, receipt_number, payment_date AS date, amount, method, reference, notes FROM payments WHERE invoice_id=? ORDER BY payment_date,id'); $payments->execute([$id]); $invoice['payments']=$payments->fetchAll();
        jsonResponse(['success'=>true,'data'=>$invoice]);
    }
    $q=$pdo->prepare('SELECT id, invoice_number, client_name_snapshot AS client, project_name_snapshot AS project, invoice_date, due_date, status, total, amount_paid, balance_due, currency FROM invoices WHERE company_id=? ORDER BY invoice_date DESC,id DESC'); $q->execute([$companyId]);
    jsonResponse(['success'=>true,'data'=>$q->fetchAll()]);
}

$data=requestData();
if ($method==='DELETE') {
    $id=positiveId($_GET['id'] ?? $data['id'] ?? null); if(!$id) jsonResponse(['success'=>false,'message'=>'A valid numeric invoice id is required.'],400);
    $q=$pdo->prepare('DELETE FROM invoices WHERE id=? AND company_id=?'); $q->execute([$id,$companyId]);
    if(!$q->rowCount()) jsonResponse(['success'=>false,'message'=>'Invoice not found.'],404);
    jsonResponse(['success'=>true,'message'=>'Invoice deleted.']);
}

$invoiceId=positiveId($_GET['id'] ?? $data['db_id'] ?? null);
$number=trim((string)($data['number'] ?? $data['invoice_number'] ?? ''));
$client=trim((string)($data['client'] ?? ''));
if($number==='' || $client==='') jsonResponse(['success'=>false,'message'=>'Invoice number and client are required.'],422);
$rows=$data['rows'] ?? [];
if(!is_array($rows) || count($rows)>1000) jsonResponse(['success'=>false,'message'=>'Invoice rows must be an array with at most 1000 entries.'],422);
$subtotal=0.0;
foreach($rows as $r) $subtotal+=(float)($r['qty']??0)*(float)($r['price']??0);
$tax1Rate=(float)($data['rate1']??0); $tax2Rate=(float)($data['rate2']??0);
$tax1=$subtotal*$tax1Rate/100; $tax2=($subtotal+$tax1)*$tax2Rate/100; $total=round($subtotal+$tax1+$tax2,2);
$paid=0.0; // Payment records are authoritative and are managed only by payments.php.
$balance=round($total,2);
$status='issued';
$currency=strtoupper((string)($data['currency']??'CAD')); if(!preg_match('/^[A-Z]{3}$/',$currency)) $currency='CAD';
try {
    $pdo->beginTransaction();
    if($method==='POST') {
        $q=$pdo->prepare('INSERT INTO invoices (company_id, invoice_number, invoice_date, due_date, status, currency, client_name_snapshot, client_contact_snapshot, project_name_snapshot, notes, payment_schedule, subtotal, tax1_name, tax1_rate, tax1_amount, tax2_name, tax2_rate, tax2_amount, total, amount_paid, balance_due) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
        $q->execute([$companyId,$number,$data['date']??date('Y-m-d'),$data['due']??null,$status,$currency,$client,$data['clientContact']??null,$data['project']??null,$data['notes']??null,$data['paymentSchedule']??null,$subtotal,$data['tax1']??null,$tax1Rate,$tax1,$data['tax2']??null,$tax2Rate,$tax2,$total,$paid,$balance]);
        $invoiceId=(int)$pdo->lastInsertId();
    } else {
        if(!$invoiceId) jsonResponse(['success'=>false,'message'=>'For updates, pass the numeric database invoice id as ?id= or db_id.'],400);
        $q=$pdo->prepare('UPDATE invoices SET invoice_number=?,invoice_date=?,due_date=?,status=?,currency=?,client_name_snapshot=?,client_contact_snapshot=?,project_name_snapshot=?,notes=?,payment_schedule=?,subtotal=?,tax1_name=?,tax1_rate=?,tax1_amount=?,tax2_name=?,tax2_rate=?,tax2_amount=?,total=?,amount_paid=?,balance_due=? WHERE id=? AND company_id=?');
        $q->execute([$number,$data['date']??date('Y-m-d'),$data['due']??null,$status,$currency,$client,$data['clientContact']??null,$data['project']??null,$data['notes']??null,$data['paymentSchedule']??null,$subtotal,$data['tax1']??null,$tax1Rate,$tax1,$data['tax2']??null,$tax2Rate,$tax2,$total,$paid,$balance,$invoiceId,$companyId]);
        $check=$pdo->prepare('SELECT id FROM invoices WHERE id=? AND company_id=?'); $check->execute([$invoiceId,$companyId]); if(!$check->fetch()) { $pdo->rollBack(); jsonResponse(['success'=>false,'message'=>'Invoice not found.'],404); }
        $pdo->prepare('DELETE FROM invoice_items WHERE invoice_id=?')->execute([$invoiceId]);
    }
    $paidQuery=$pdo->prepare('SELECT COALESCE(SUM(amount),0) FROM payments WHERE invoice_id=?');
    $paidQuery->execute([$invoiceId]);
    $paid=(float)$paidQuery->fetchColumn();
    if($paid>$total+0.001) throw new RuntimeException('New invoice total is lower than payments already recorded.');
    $balance=round($total-$paid,2);
    $status=$paid<=0?'issued':($balance<=0?'paid':'partially_paid');
    $pdo->prepare('UPDATE invoices SET amount_paid=?,balance_due=?,status=? WHERE id=?')->execute([round($paid,2),$balance,$status,$invoiceId]);
    $item=$pdo->prepare('INSERT INTO invoice_items (invoice_id,sort_order,description,unit,quantity,unit_price,line_total) VALUES (?,?,?,?,?,?,?)');
    foreach($rows as $i=>$r) { $qty=(float)($r['qty']??0); $price=(float)($r['price']??0); $item->execute([$invoiceId,$i,trim((string)($r['description']??'')),(string)($r['unit']??''),$qty,$price,$qty*$price]); }
    // Payment history is authoritative and is never replaced by invoice edits.
    $pdo->commit();
    jsonResponse(['success'=>true,'id'=>$invoiceId,'subtotal'=>round($subtotal,2),'total'=>$total,'amount_paid'=>round($paid,2),'balance_due'=>$balance,'message'=>'Invoice saved.'],$method==='POST'?201:200);
} catch(Throwable $e) {
    if($pdo->inTransaction()) $pdo->rollBack(); error_log('Reno Calc invoices API: '.$e->getMessage());
    jsonResponse(['success'=>false,'message'=>'Could not save invoice. Check that its number is unique and its fields are valid.'],500);
}
