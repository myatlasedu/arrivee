import { http } from "@/lib/http";
import type { Payment } from "@/store/setup.store";

// How families pay one campus: /api/arrivee/campuses/<id>/payment/ (Campus invoice_* fields + PaymentGatewayConfig)

type PaymentDto = {
  payment_gateway: "" | "icici"; merchant_id: string; aggregator_id: string; has_secret_key: boolean;
  invoice_bank_account_name: string; invoice_bank_account_number: string; invoice_bank_ifsc: string;
  invoice_bank_name: string; invoice_bank_branch: string;
  invoice_payment_note: string; fee_policy_pdf: string; fee_policy_pdf_url: string;
  invoice_title: string; invoice_receipt_prefix: string; invoice_contact_number: string; invoice_email: string;
  invoice_website: string; invoice_fee_policy: string; invoice_footer_note: string; invoice_signature_label: string;
};

const toPayment = (dto: PaymentDto): Payment => ({
  online: dto.payment_gateway === "icici", merchantId: dto.merchant_id, aggregatorId: dto.aggregator_id, secretSet: dto.has_secret_key,
  accountName: dto.invoice_bank_account_name, accountNumber: dto.invoice_bank_account_number, ifsc: dto.invoice_bank_ifsc,
  bankName: dto.invoice_bank_name, branch: dto.invoice_bank_branch,
  note: dto.invoice_payment_note, policyPdfKey: dto.fee_policy_pdf, policyPdfUrl: dto.fee_policy_pdf_url,
  receiptTitle: dto.invoice_title, receiptPrefix: dto.invoice_receipt_prefix, receiptPhone: dto.invoice_contact_number,
  receiptEmail: dto.invoice_email, receiptWebsite: dto.invoice_website, receiptPolicy: dto.invoice_fee_policy,
  receiptFooter: dto.invoice_footer_note, receiptSignature: dto.invoice_signature_label,
});

/** Everything but the secret key, which has its own call */
const paymentBody = (payment: Payment) => ({
  payment_gateway: payment.online ? "icici" : "", merchant_id: payment.merchantId.trim(), aggregator_id: payment.aggregatorId.trim(),
  invoice_bank_account_name: payment.accountName.trim(), invoice_bank_account_number: payment.accountNumber,
  invoice_bank_ifsc: payment.ifsc, invoice_bank_name: payment.bankName.trim(), invoice_bank_branch: payment.branch.trim(),
  invoice_payment_note: payment.note, fee_policy_pdf: payment.policyPdfKey,
  invoice_title: payment.receiptTitle, invoice_receipt_prefix: payment.receiptPrefix, invoice_contact_number: payment.receiptPhone,
  invoice_email: payment.receiptEmail, invoice_website: payment.receiptWebsite, invoice_fee_policy: payment.receiptPolicy,
  invoice_footer_note: payment.receiptFooter, invoice_signature_label: payment.receiptSignature,
});

const url = (campusId: string) => `/arrivee/campuses/${campusId}/payment/`;

export async function getPayment(campusId: string) {
  const { data } = await http.get<PaymentDto>(url(campusId));
  return toPayment(data);
}

export async function updatePayment(campusId: string, payment: Payment) {
  await http.patch(url(campusId), paymentBody(payment));
}

/** Saves the ICICI details with a new secret key. The key goes to the server only and is never read back. */
export async function saveSecretKey(campusId: string, merchantId: string, aggregatorId: string, secretKey: string) {
  await http.patch(url(campusId), { merchant_id: merchantId.trim(), aggregator_id: aggregatorId.trim(), secret_key: secretKey.trim() });
}

/** Removes the key; online payment is turned off with it, since it can't work without one */
export async function removeSecretKey(campusId: string) {
  await http.patch(url(campusId), { secret_key: "", payment_gateway: "" });
}
