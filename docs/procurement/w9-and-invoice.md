# W-9 and invoice checklist

What a school's purchasing office needs to pay Brazework, Inc. for a **$1,500** pilot, and what's still missing. Linear BRA-29 tracks getting paid.

> **Never put the EIN, bank details, account or routing numbers, or a filled-in W-9 in this repo** (it's public). Keep them in Bitwarden and send them to the school through its own vendor portal or secure upload, never by plain email if the school offers better.

## Where it stands (1 December 2026)

| Step | Status |
|---|---|
| Company formed: Brazework, Inc., Delaware, through Stripe Atlas | Done (late November) |
| **EIN** from the IRS | **Missing.** Everything below waits on it |
| Business bank account (to receive ACH or checks) | Missing; needs the EIN |
| W-9 | Missing; needs the EIN |
| Invoice template | Missing |
| Stripe | Not live. Not needed for a school: schools pay invoices and purchase orders |

## Steps, in order

1. **Get the EIN.** Check the Stripe Atlas dashboard for it. Save the IRS confirmation letter (CP 575) in the company's files, not here.
2. **Open the business bank account** with the EIN and the formation documents.
3. **Fill in the W-9** (IRS form, current revision from irs.gov):
   - Line 1: Brazework, Inc.
   - Line 3a: C corporation **[Founders: confirm]** the tax classification Stripe Atlas set up (C corporation is the Atlas default).
   - Address: the company's mailing address **[Founders: confirm]** which one (Atlas's registered agent address is usually not the one to use).
   - Part I: the EIN. Part II: signed and dated by an officer.
   - Keep the signed PDF in Bitwarden or the company drive.
4. **Get set up as a supplier at the school.** Most schools need, through their vendor portal:
   - the W-9;
   - an ACH or remittance form (bank details go here, on the school's form);
   - sometimes a certificate of insurance (**[Founders: confirm]** whether Brazework has any; some schools waive it for small purchases);
   - sometimes a conflict-of-interest or debarment form, or a small or diverse business form.
5. **Get the purchase order.** A $1,500 pilot is usually under a school's bid threshold, so the department can buy it with a PO or a purchasing card. Put the PO number on the invoice.
6. **Send the invoice** (template below), to the address on the PO.
7. **Track it.** Net 30 is typical; follow up at 30 days.

## Invoice template: what it needs

- **From:** Brazework, Inc., mailing address, hello@brazework.com (or billing@ once it exists, **[Founders: confirm]**)
- **To:** the school's accounts payable address from the PO, and the department contact
- **Invoice number** (start at `BW-0001`), **date**, **PO number**, **payment terms** (Net 30)
- **Line item:** "Brazework semester pilot: `[department]`, `[term]`" · 1 · **$1,500.00**
- No sales tax line unless a founder confirms one applies (**[Founders: confirm]** with an accountant)
- **How to pay:** "ACH or check; remittance details are on file with your supplier record." Don't print bank numbers on the invoice if the school has them on file.
- A line on terms: the pilot is credited toward the first year if the school buys a Department or Campus plan.

Pricing is **per school, never per club or student**: pilot $1,500 a semester; Department $6,000 a year (5 faculty seats, then $600 a seat); Campus $18,000–45,000 a year by enrollment for the first 10 founding schools (`web/src/lib/pricing.ts`).
