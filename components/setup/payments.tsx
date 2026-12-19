"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { File01Icon, InformationCircleIcon, LinkSquare02Icon, ViewIcon, ViewOffSlashIcon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { Chip, DataTable, Who } from "@/components/setup/data-table";
import { pageCampuses } from "@/api/campus.api";
import { Labelled } from "@/components/setup/canvas";
import { Group, Hint } from "@/components/setup/inspector";
import { btn, btnGhost, control, iconBtn, SwitchRow } from "@/components/setup/ui";
import { useDraft, useSaving } from "@/hooks/use-draft";
import { SheetForm } from "@/components/setup/sheet-form";
import { cn } from "@/lib/utils";
import { removeSecretKey, saveSecretKey, updatePayment } from "@/services/payment.service";
import { uploadFile } from "@/services/upload.service";
import { bankFilled, IFSC_RE, paymentGaps, paymentOf, useSetup, type Campus, type Payment } from "@/store/setup.store";

// Campus-wise payment set-up: how families pay the application fee (step 2) and the admission fee (step 8).
// Saved through /api/arrivee/campuses/<id>/payment/ into schools.Campus and schools.PaymentGatewayConfig.

const star = <span className="text-error"> *</span>;
const need = (v: string, msg: string) => (v.trim() ? undefined : msg);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WEBSITE_RE = /^https?:\/\/\S+\.\S+/;

/** Every campus and whether its families can pay yet; a row opens its payment set-up */
export function Payments() {
  const { campuses, sel, select } = useSetup();
  // The list comes paged from the server; each campus's payment set-up was loaded with the page
  const withPay = (c: Campus) => campuses.find((x) => x.id === c.id) ?? c;

  return (
    <DataTable<Campus>
      title="Payments"
      sub="Set how families pay the application and admission fees at each campus. Each campus has its own gateway, bank account and receipt."
      queryKey={["payments"]}
      version={JSON.stringify(campuses.map((c) => c.pay))}
      fetchPage={pageCampuses}
      rowKey={(c) => c.id}
      onOpen={(c) => select({ kind: "payment", id: c.id })}
      isOpen={(c) => sel.kind === "payment" && sel.id === c.id}
      noun={["campus", "campuses"]}
      search="Search by campus or address"
      empty={{ icon: Wallet01Icon, title: "No campuses yet", body: "Add a campus under Campuses and gates, then set how its families pay." }}
      columns={[
        { key: "campus", label: "Campus", cell: (c) => <Who icon={Wallet01Icon} name={c.name || "Unnamed campus"} sub={c.address.trim() || undefined} /> },
        {
          key: "methods", label: "Families pay by", hideBelow: "sm", cell: (c) => {
            const p = paymentOf(withPay(c));
            const methods = [p.online && "Online", bankFilled(p).every(Boolean) && "Bank transfer"].filter((x): x is string => !!x);
            return <span className="flex flex-wrap gap-1">{methods.length ? methods.map((m) => <Chip key={m} tone="accent">{m}</Chip>) : <span className="text-fg-muted">Nothing yet</span>}</span>;
          },
        },
        {
          key: "ready", label: "Status", cell: (c) => {
            const gaps = paymentGaps(withPay(c));
            return gaps.length ? <span title={gaps.join("; ")}><Chip tone="warn">Can&apos;t pay yet</Chip></span> : <Chip tone="success">Ready</Chip>;
          },
        },
        {
          key: "why", label: "What's missing", hideBelow: "lg", cell: (c) => {
            const gaps = paymentGaps(withPay(c));
            return <span className={gaps.length ? "text-warn" : "text-fg-muted"}>{gaps.length ? gaps.join("; ") : "Nothing"}</span>;
          },
        },
      ]}
    />
  );
}

/** Settings for one campus's payments. Changes save on their own once they're complete. */
export function PaymentPanel({ c }: { c: Campus }) {
  const { sync, notify, select } = useSetup();
  // Typing changes this copy; Save sends it
  const { draft: p, patch: upd, dirty } = useDraft(paymentOf(c));
  const { saving, error, run } = useSaving();
  const store = (patch: Partial<Payment>) => sync((d) => { const x = d.campuses.find((y) => y.id === c.id)!; x.pay = { ...paymentOf(x), ...patch }; });

  // Typed once and sent to the server; never kept in the browser
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [confirm, setConfirm] = useState(p.accountNumber);
  const [pdfProgress, setPdfProgress] = useState<number>();
  const [pdfError, setPdfError] = useState("");

  const bank = bankFilled(p);
  const bankStarted = bank.some(Boolean);
  const accountError = !bankStarted ? undefined : !p.accountNumber ? "Enter the account number" : /^\d{9,18}$/.test(p.accountNumber) ? undefined : "An account number is 9 to 18 digits";
  const confirmError = confirm !== p.accountNumber ? "The account numbers don't match" : undefined;
  const ifscError = !bankStarted ? undefined : !p.ifsc ? "Enter the IFSC" : IFSC_RE.test(p.ifsc) ? undefined : "An IFSC is 11 characters, like ICIC0001234";
  const emailError = !p.receiptEmail || EMAIL_RE.test(p.receiptEmail) ? undefined : "Enter an email address, like accounts@school.org";
  const websiteError = !p.receiptWebsite || WEBSITE_RE.test(p.receiptWebsite) ? undefined : "Enter a full link that starts with https://";
  const onlineIncomplete = p.online && !(p.merchantId.trim() && p.aggregatorId.trim() && p.secretSet);

  // Saved once nothing on the form is wrong; the line under the heading says what is holding it back
  const holdUps = [
    onlineIncomplete && "online payment needs the merchant ID, aggregator ID and a saved key",
    bankStarted && !bank.every(Boolean) && "fill in every bank detail, or clear them all",
    (accountError || ifscError) && "fix the bank details",
    confirmError && "re-enter the account number to match",
    (emailError || websiteError) && "fix the receipt email or website",
  ].filter((x): x is string => !!x);
  const save = () => run(async () => {
    await updatePayment(c.id, p);
    store(p);
    notify(`Saved payments for ${c.name || "the campus"}`);
    select({ kind: "payments" });
  });

  const saveKey = async () => {
    if (!secret.trim()) return;
    setSavingKey(true);
    try {
      await saveSecretKey(c.id, p.merchantId, p.aggregatorId, secret);
      upd({ secretSet: true });
      store({ secretSet: true, merchantId: p.merchantId, aggregatorId: p.aggregatorId });
      setSecret("");
      notify("Secret key saved");
    } catch (error) {
      notify(`Key not saved: ${(error as Error).message}`);
    } finally {
      setSavingKey(false);
    }
  };

  const removeKey = async () => {
    try {
      await removeSecretKey(c.id);
      upd({ secretSet: false, online: false });
      store({ secretSet: false, online: false });
      notify("Key removed. Online payment is off until a new key is saved");
    } catch (error) {
      notify(`Key not removed: ${(error as Error).message}`);
    }
  };

  const uploadPolicy = async (file?: File) => {
    if (!file) return;
    setPdfError("");
    setPdfProgress(0);
    try {
      const { key, url } = await uploadFile("fee_policy", file, setPdfProgress);
      upd({ policyPdfKey: key, policyPdfUrl: url });
    } catch (error) {
      setPdfError((error as Error).message);
    } finally {
      setPdfProgress(undefined);
    }
  };
  const policyName = p.policyPdfKey.split("/").pop()?.replace(/_\d{10}(\.pdf)$/i, "$1");

  return (
    <SheetForm title={c.name || "Campus"} description="How families pay at this campus" onSubmit={() => void save()} saving={saving} error={error}
      canSave={dirty && !holdUps.length} why={dirty ? `Before saving: ${holdUps[0] ?? ""}` : "Change something to save"}>
        <Group>
          <div className="flex gap-2 rounded-container bg-accent-soft px-3 py-3 text-small text-fg">
            <HugeiconsIcon icon={InformationCircleIcon} className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            <p>
              Families pay the application and admission fees from their journey. Online payments complete the step as soon as the bank confirms them.
              A bank transfer needs the family to upload a receipt, which admissions approves.
            </p>
          </div>
          <p className={cn("text-caption", holdUps.length ? "text-warn" : "text-fg-muted")} role="status">
            {holdUps.length ? `Still needed: ${holdUps.join("; ")}.` : "Press Save changes when you're done. The secret key saves on its own button."}
          </p>
        </Group>

        <Group title="Online payment">
          <SwitchRow title="Pay online" sub="Families pay on ICICI Bank's secure page by UPI, card or net banking" checked={p.online} onChange={(online) => upd({ online })} />
          <Labelled id="pay-gw" label="Payment gateway">
            <input id="pay-gw" value="ICICI Bank" readOnly aria-readonly className={cn(control, "text-fg-muted")} />
          </Labelled>
          <Hint>ICICI Bank is the only gateway connected for now.</Hint>
          <Labelled id="pay-mid" label={<>Merchant ID{p.online && star}</>} error={p.online ? need(p.merchantId, "Enter the merchant ID from ICICI") : undefined}>
            <input id="pay-mid" name="icici-merchant-id" data-1p-ignore data-lpignore="true" data-bwignore value={p.merchantId} autoComplete="off"
              aria-invalid={(p.online && !p.merchantId.trim()) || undefined} className={control} onChange={(e) => upd({ merchantId: e.target.value.trim() })} />
          </Labelled>
          <Labelled id="pay-agg" label={<>Aggregator ID{p.online && star}</>} error={p.online ? need(p.aggregatorId, "Enter the aggregator ID from ICICI") : undefined}>
            <input id="pay-agg" name="icici-aggregator-id" data-1p-ignore data-lpignore="true" data-bwignore value={p.aggregatorId} autoComplete="off"
              aria-invalid={(p.online && !p.aggregatorId.trim()) || undefined} className={control} onChange={(e) => upd({ aggregatorId: e.target.value.trim() })} />
          </Labelled>
          <Labelled id="pay-secret" label={<>Secret key{p.online && star}</>} error={p.online && !p.secretSet ? "Save the secret key from ICICI" : undefined}>
            <div className="flex gap-1">
              {/* new-password + the manager opt-outs: otherwise browsers fill a saved login into the aggregator ID and this field */}
              <input id="pay-secret" name="icici-secret-key" type={showSecret ? "text" : "password"} value={secret} autoComplete="new-password" spellCheck={false}
                data-1p-ignore data-lpignore="true" data-bwignore
                placeholder={p.secretSet ? "Saved. Enter a new key to replace it" : "Paste the key"} aria-invalid={(p.online && !p.secretSet) || undefined} className={control}
                onChange={(e) => setSecret(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void saveKey(); } }} />
              <button type="button" className={iconBtn} aria-label={showSecret ? "Hide the key" : "Show the key"} onClick={() => setShowSecret(!showSecret)}>
                {showSecret ? <HugeiconsIcon icon={ViewOffSlashIcon} className="size-4" aria-hidden /> : <HugeiconsIcon icon={ViewIcon} className="size-4" aria-hidden />}
              </button>
            </div>
          </Labelled>
          <div className="flex flex-wrap gap-1">
            <button type="button" className={cn(btn, "disabled:opacity-60")} disabled={!secret.trim() || savingKey} title={!secret.trim() ? "Paste the key first" : undefined} onClick={() => void saveKey()}>
              {savingKey ? "Saving…" : "Save key"}
            </button>
            {p.secretSet && <button type="button" className={btnGhost} onClick={() => void removeKey()}>Remove key</button>}
          </div>
          <Hint>
            {secret.trim() ? "Not saved yet. Press Save key." : "All three come from ICICI's merchant onboarding email. The key goes to the server only and is never shown again."}
          </Hint>
        </Group>

        <Group title="Bank account">
          <Hint>For families who pay by bank transfer, and printed on receipts. Fill in all of it, or leave it empty.</Hint>
          <Labelled id="pay-acname" label="Account name" error={bankStarted ? need(p.accountName, "Enter the name on the account") : undefined}>
            <input id="pay-acname" value={p.accountName} placeholder="As the bank has it" className={control} onChange={(e) => upd({ accountName: e.target.value })} />
          </Labelled>
          <Labelled id="pay-acno" label="Account number" error={accountError}>
            <input id="pay-acno" inputMode="numeric" autoComplete="off" value={p.accountNumber} aria-invalid={!!accountError || undefined} className={control}
              onChange={(e) => upd({ accountNumber: e.target.value.replace(/\D/g, "") })} />
          </Labelled>
          <Labelled id="pay-acno2" label="Re-enter account number" error={confirmError}>
            <input id="pay-acno2" inputMode="numeric" autoComplete="off" value={confirm} aria-invalid={!!confirmError || undefined} className={control}
              onPaste={(e) => e.preventDefault()} onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ""))} />
          </Labelled>
          <Hint>Typed twice so a wrong digit doesn&apos;t send families&apos; money to someone else.</Hint>
          <Labelled id="pay-ifsc" label="IFSC" error={ifscError}>
            <input id="pay-ifsc" value={p.ifsc} maxLength={11} placeholder="ICIC0001234" autoComplete="off" aria-invalid={!!ifscError || undefined} className={cn(control, "uppercase")}
              onChange={(e) => upd({ ifsc: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
          </Labelled>
          <Labelled id="pay-bank" label="Bank name" error={bankStarted ? need(p.bankName, "Enter the bank's name") : undefined}>
            <input id="pay-bank" value={p.bankName} placeholder="e.g. ICICI Bank" className={control} onChange={(e) => upd({ bankName: e.target.value })} />
          </Labelled>
          <Labelled id="pay-branch" label="Branch">
            <input id="pay-branch" value={p.branch} placeholder="e.g. Kothrud, Pune" className={control} onChange={(e) => upd({ branch: e.target.value })} />
          </Labelled>
        </Group>

        <Group title="Shown to families">
          <Labelled id="pay-note" label="Payment note">
            <textarea id="pay-note" rows={3} value={p.note} className={cn(control, "h-auto resize-y py-2")}
              placeholder="e.g. Write your child's name and application number in the payment remarks."
              onChange={(e) => upd({ note: e.target.value })} />
          </Labelled>
          <Hint>Shown beside the bank details, and printed on the receipt.</Hint>
          <div className="flex flex-col">
            <p className="mb-1 text-small text-fg" id="pay-pdf-label">Fee policy (PDF)</p>
            <div className="flex flex-wrap items-center gap-2">
              {p.policyPdfKey && (
                <a href={p.policyPdfUrl} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1 text-small text-fg underline-offset-2 hover:underline">
                  <HugeiconsIcon icon={File01Icon} className="size-4 shrink-0" aria-hidden /><span className="truncate">{policyName}</span><HugeiconsIcon icon={LinkSquare02Icon} className="size-3 shrink-0" aria-hidden />
                </a>
              )}
              <label className={cn(btn, "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-focus", pdfProgress !== undefined && "pointer-events-none opacity-60")}>
                {pdfProgress !== undefined ? `Uploading… ${pdfProgress}%` : p.policyPdfKey ? "Replace" : "Upload"}
                <input type="file" accept="application/pdf" aria-labelledby="pay-pdf-label" className="sr-only" disabled={pdfProgress !== undefined}
                  onChange={(e) => { void uploadPolicy(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {p.policyPdfKey && pdfProgress === undefined && <button type="button" className={btnGhost} onClick={() => upd({ policyPdfKey: "", policyPdfUrl: "" })}>Remove</button>}
            </div>
            <p className={cn("mt-1 text-caption", pdfError ? "text-error" : "text-fg-muted")} role={pdfError ? "alert" : undefined}>
              {pdfError || "Families read it before they accept an offer. Up to 10 MB."}
            </p>
          </div>
        </Group>

        <Group title="Receipt">
          <Hint>Printed on the receipt families download after paying.</Hint>
          <Labelled id="pay-rtitle" label="Receipt title">
            <input id="pay-rtitle" value={p.receiptTitle} className={control} onChange={(e) => upd({ receiptTitle: e.target.value })} />
          </Labelled>
          <Labelled id="pay-rprefix" label="Receipt number prefix">
            <input id="pay-rprefix" value={p.receiptPrefix} placeholder="e.g. GVS-KOT-" className={control} onChange={(e) => upd({ receiptPrefix: e.target.value })} />
          </Labelled>
          <Labelled id="pay-rphone" label="Contact number">
            <input id="pay-rphone" type="tel" value={p.receiptPhone} className={control} onChange={(e) => upd({ receiptPhone: e.target.value })} />
          </Labelled>
          <Labelled id="pay-remail" label="Email" error={emailError}>
            <input id="pay-remail" type="email" value={p.receiptEmail} placeholder="accounts@school.org" className={control} onChange={(e) => upd({ receiptEmail: e.target.value.trim() })} />
          </Labelled>
          <Labelled id="pay-rweb" label="Website" error={websiteError}>
            <input id="pay-rweb" type="url" value={p.receiptWebsite} placeholder="https://" className={control} onChange={(e) => upd({ receiptWebsite: e.target.value.trim() })} />
          </Labelled>
          <Labelled id="pay-rpolicy" label="Fee policy lines">
            <textarea id="pay-rpolicy" rows={3} value={p.receiptPolicy} placeholder="e.g. Fees once paid are not refundable, except the caution deposit."
              className={cn(control, "h-auto resize-y py-2")} onChange={(e) => upd({ receiptPolicy: e.target.value })} />
          </Labelled>
          <Labelled id="pay-rfooter" label="Footer note">
            <input id="pay-rfooter" value={p.receiptFooter} className={control} onChange={(e) => upd({ receiptFooter: e.target.value })} />
          </Labelled>
          <Labelled id="pay-rsign" label="Signature label">
            <input id="pay-rsign" value={p.receiptSignature} className={control} onChange={(e) => upd({ receiptSignature: e.target.value })} />
          </Labelled>
        </Group>
    </SheetForm>
  );
}
