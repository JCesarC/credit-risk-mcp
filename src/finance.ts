const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

export function monthlyPayment(principal: number, annualRatePct: number, months: number): number {
    const r = annualRatePct / 100 / 12;
    if (r === 0) return principal / months;
    return (principal * r) / (1 - Math.pow(1 + r, -months));
}

export function amortization(principal: number, annualRatePct: number, months: number) {
    const r = annualRatePct / 100 / 12;
    const pmt = monthlyPayment(principal, annualRatePct, months);
    let balance = principal;
    const rows = [];
    for (let n = 1; n <= months; n++) {
        const interest = balance * r;
        const capital = pmt - interest;
        balance = Math.max(0, balance - capital);
        rows.push({ n, payment: round(pmt), interest: round(interest), capital: round(capital), balance: round(balance) });
    }
    return { payment: round(pmt), totalInterest: round(pmt * months - principal), rows };
}

export function scoreApplicant(a: { monthlyIncome: number; monthlyDebt: number; requestedPayment: number; monthsEmployed: number; latePayments12m: number }) {
    const dti = (a.monthlyDebt + a.requestedPayment) / a.monthlyIncome;
    let score = 100;
    const reasons: string[] = [];
    if (dti > 0.5) { score -= 40; reasons.push(`High DTI (${(dti * 100).toFixed(1)}%)`); }
    else if (dti > 0.35) { score -= 20; reasons.push(`Moderate DTI (${(dti * 100).toFixed(1)}%)`); }
    if (a.monthsEmployed < 6) { score -= 20; reasons.push('Less than 6 months of employment'); }
    if (a.latePayments12m > 0) { score -= 15 * Math.min(a.latePayments12m, 3); reasons.push(`${a.latePayments12m} late payments in the last 12 months`); }
    const decision = score >= 70 ? 'APPROVE' : score >= 50 ? 'MANUAL_REVIEW' : 'REJECT';
    return { score: Math.max(0, score), dti: round(dti, 4), decision, reasons };
}

const BANKS: Record<string, string> = { '002': 'Banamex', '012': 'BBVA México', '014': 'Santander', '021': 'HSBC', '072': 'Banorte', '127': 'Azteca', '137': 'BanCoppel', '638': 'Nu México' };

export function validateClabe(clabe: string) {
    if (!/^\d{18}$/.test(clabe)) return { valid: false, reason: 'Must be exactly 18 digits' };
    const w = [3, 7, 1];
    const sum = [...clabe.slice(0, 17)].reduce((s, d, i) => s + ((Number(d) * w[i % 3]) % 10), 0);
    const check = (10 - (sum % 10)) % 10;
    const valid = check === Number(clabe[17]);
    return { valid, bankCode: clabe.slice(0, 3), bank: BANKS[clabe.slice(0, 3)] ?? 'Unknown', reason: valid ? undefined : 'Invalid check digit' };
}