<?php
declare(strict_types=1);
require_once __DIR__ . '/db.php';
$method=requireMethod(['GET','POST','DELETE']);

function refreshInvoicePaymentTotals(PDO $pdo, int $invoiceId): void {
    $q=$pdo->prepare('SELECT total FROM invoices WHERE id=?'); $q->execute([$invoiceId]); $invoice=$q->fetch();
    if(!$invoice) return;
    $p=$pdo->prepare('SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE invoice_id=?'); $p->execute([$invoiceId]); $paid=(float)$p->fetch()['paid'];
    $total=(float)$invoice['total']; $balance=max(0,round($total-$paid,2));
    $status=$paid<=0?'issued':($balance<=0?'paid':'partially_paid');
    $u=$pdo->prepare('UPDATE invoices SET amount_paid=?,balance_due=?,status=? WHERE id=?'); $u->execute([round($paid,2),$balance,$status,$invoiceId]);
}

if($method==='GET') {
    $invoiceId=positiveId($_GET['invoice_id']??null);
    if(!$invoiceId) jsonResponse(['success'=>false,'message'=>'invoice_id is required.'],400);
    $check=$pdo->prepare('SELECT id FROM invoices WHERE id=? AND company_id=?'); $check->execute([$invoiceId,$companyId]); if(!$check->fetch()) jsonResponse(['success'=>false,'message'=>'Invoice not found.'],404);
    $q=$pdo->prepare('SELECT p.id,p.receipt_number,p.payment_date AS date,p.amount,p.method,p.reference,p.notes FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.invoice_id=? AND i.company_id=? ORDER BY p.payment_date,p.id'); $q->execute([$invoiceId,$companyId]);
    jsonResponse(['success'=>true,'data'=>$q->fetchAll()]);
}

$data=requestData();
if($method==='POST') {
    $invoiceId=positiveId($data['invoice_id']??null); $amount=filter_var($data['amount']??null,FILTER_VALIDATE_FLOAT);
    if(!$invoiceId || $amount===false || $amount<=0) jsonResponse(['success'=>false,'message'=>'A valid invoice_id and positive payment amount are required.'],422);
    $pdo->beginTransaction();
    try {
        $q=$pdo->prepare('SELECT total FROM invoices WHERE id=? AND company_id=? FOR UPDATE'); $q->execute([$invoiceId,$companyId]); $invoice=$q->fetch();
        if(!$invoice) { $pdo->rollBack(); jsonResponse(['success'=>false,'message'=>'Invoice not found.'],404); }
        $sum=$pdo->prepare('SELECT COALESCE(SUM(amount),0) FROM payments WHERE invoice_id=?'); $sum->execute([$invoiceId]); $paid=(float)$sum->fetchColumn();
        if($paid+(float)$amount>(float)$invoice['total']+0.001) { $pdo->rollBack(); jsonResponse(['success'=>false,'message'=>'Payment exceeds the remaining invoice balance.'],422); }
        $receipt=trim((string)($data['receipt_number']??('RCPT-'.date('YmdHis').'-'.random_int(100,999))));
        $methods=['bank_transfer','cash','card','cheque','other']; $paymentMethod=in_array(($data['method']??'other'),$methods,true)?$data['method']:'other';
        $insert=$pdo->prepare('INSERT INTO payments (invoice_id,receipt_number,payment_date,amount,method,reference,notes) VALUES (?,?,?,?,?,?,?)');
        $insert->execute([$invoiceId,$receipt,$data['date']??date('Y-m-d'),round((float)$amount,2),$paymentMethod,$data['reference']??null,$data['notes']??null]);
        $paymentId=(int)$pdo->lastInsertId(); refreshInvoicePaymentTotals($pdo,$invoiceId); $pdo->commit();
        jsonResponse(['success'=>true,'id'=>$paymentId,'receipt_number'=>$receipt,'message'=>'Payment recorded.'],201);
    } catch(Throwable $e) { if($pdo->inTransaction())$pdo->rollBack(); error_log('Reno Calc payments API: '.$e->getMessage()); jsonResponse(['success'=>false,'message'=>'Could not record payment.'],500); }
}

$id=positiveId($_GET['id']??$data['id']??null); if(!$id) jsonResponse(['success'=>false,'message'=>'A valid payment id is required.'],400);
$pdo->beginTransaction();
try {
    $q=$pdo->prepare('SELECT p.invoice_id FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE p.id=? AND i.company_id=? FOR UPDATE'); $q->execute([$id,$companyId]); $row=$q->fetch();
    if(!$row) { $pdo->rollBack(); jsonResponse(['success'=>false,'message'=>'Payment not found.'],404); }
    $pdo->prepare('DELETE FROM payments WHERE id=?')->execute([$id]); refreshInvoicePaymentTotals($pdo,(int)$row['invoice_id']); $pdo->commit();
    jsonResponse(['success'=>true,'message'=>'Payment deleted and invoice balance recalculated.']);
} catch(Throwable $e) { if($pdo->inTransaction())$pdo->rollBack(); error_log('Reno Calc payment delete: '.$e->getMessage()); jsonResponse(['success'=>false,'message'=>'Could not delete payment.'],500); }
