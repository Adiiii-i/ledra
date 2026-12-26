export function parseIndianAmount(raw: string): number {
	const cleaned = raw.replace(/[₹,\s]/g, '').trim();
	const lakhMatch = cleaned.match(/^([\d.]+)l(?:akhs?)?$/i);
	if (lakhMatch) return Math.round(parseFloat(lakhMatch[1]) * 100000);
	const crMatch = cleaned.match(/^([\d.]+)cr(?:ores?)?$/i);
	if (crMatch) return Math.round(parseFloat(crMatch[1]) * 10000000);
	const num = parseFloat(cleaned);
	return Number.isFinite(num) ? num : 0;
}

function extractAmountsNear(line: string, labelRegex: RegExp): number {
	const m = line.match(labelRegex);
	if (!m) return 0;
	return parseIndianAmount(m[1] || '0');
}

export type DeterministicGstSummary = {
	source: 'gstr2b_json' | 'csv_or_text';
	outwardTaxable: number;
	igstOutput: number;
	cgstOutput: number;
	sgstOutput: number;
	eligibleItc: number;
	blockedItc: number;
	rcmLiability: number;
	netPayable: number;
	invoiceCount: number;
	notes: string[];
	gstnJson: Record<string, unknown>;
};

export function computeDeterministicGst(
	rawInput: string,
	gstin: string,
	period: string
): DeterministicGstSummary {
	const notes: string[] = [];
	let outwardTaxable = 0;
	let igstOutput = 0;
	let cgstOutput = 0;
	let sgstOutput = 0;
	let eligibleItc = 0;
	let blockedItc = 0;
	let rcmLiability = 0;
	let invoiceCount = 0;
	let source: 'gstr2b_json' | 'csv_or_text' = 'csv_or_text';

	// 1. Try GSTR-2B / GSTN JSON parsing first
	const trimmed = rawInput.trim();
	if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
		try {
			const parsed = JSON.parse(trimmed);
			const b2bList =
				parsed?.data?.docdata?.b2b || parsed?.docdata?.b2b || parsed?.b2b || [];
			if (Array.isArray(b2bList) && b2bList.length > 0) {
				source = 'gstr2b_json';
				for (const supplier of b2bList) {
					const invs = supplier?.inv || [];
					for (const inv of invs) {
						invoiceCount += 1;
						const igst = Number(inv?.igst || 0);
						const cgst = Number(inv?.cgst || 0);
						const sgst = Number(inv?.sgst || 0);
						if (inv?.itcavl === 'N') {
							blockedItc += igst + cgst + sgst;
						} else {
							eligibleItc += igst + cgst + sgst;
						}
						if (inv?.rev === 'Y') {
							rcmLiability += igst + cgst + sgst;
						}
					}
				}
				notes.push(`Parsed ${invoiceCount} GSTR-2B B2B invoices deterministically.`);
			}
		} catch {
			// Fall back to line-by-line parser
		}
	}

	// 2. Line-by-line deterministic parser for CSV / narrative registers / Recon Summary
	if (source === 'csv_or_text') {
		if (rawInput.includes('GSTR-2B vs Purchase Register Reconciliation Summary')) {
			const matchedMatch = rawInput.match(/Matched Invoices:\s*(\d+)\s*\(Eligible ITC:\s*₹?([\d,]+)/i);
			const missingMatch = rawInput.match(/Missing in GSTR-2B[^:]*:\s*(\d+)\s*\(At-risk ITC:\s*₹?([\d,]+)/i);
			if (matchedMatch) {
				invoiceCount += Number(matchedMatch[1] || 1);
				eligibleItc += parseIndianAmount(matchedMatch[2] || '0');
			}
			if (missingMatch) {
				invoiceCount += Number(missingMatch[1] || 0);
				const atRisk = parseIndianAmount(missingMatch[2] || '0');
				if (atRisk > 0) {
					notes.push(`Rule 36(4) / GSTR-2B mismatch at-risk ITC excluded from claim: ₹${atRisk.toLocaleString('en-IN')}`);
				}
			}
		}

		const lines = rawInput.split('\n');
		for (const rawLine of lines) {
			const line = rawLine.trim();
			if (!line) continue;
			const lower = line.toLowerCase();

			const isOutward =
				lower.includes('outward') ||
				lower.includes('sales') ||
				lower.includes('export') ||
				lower.includes('supply made');
			const isBlocked =
				lower.includes('blocked') ||
				lower.includes('17(5)') ||
				lower.includes('motor car') ||
				lower.includes('suv');
			const isMissing2b =
				lower.includes('missing in gstr-2b') ||
				lower.includes('not filed') ||
				lower.includes('not in 2b');
			const isRcm = lower.includes('rcm') || lower.includes('9(3)') || lower.includes('reverse charge');

			const taxable = extractAmountsNear(line, /taxable(?:\s+value)?[:\s₹]*([\d,]+(?:\.\d+)?(?:l|cr)?)/i);
			const cgst = extractAmountsNear(line, /cgst(?:\s+\d+%)?[:\s₹]*([\d,]+(?:\.\d+)?(?:l|cr)?)/i);
			const sgst = extractAmountsNear(line, /sgst(?:\s+\d+%)?[:\s₹]*([\d,]+(?:\.\d+)?(?:l|cr)?)/i);
			const igst = extractAmountsNear(line, /igst(?:\s+\d+%[^:\d]*)?[:=\s₹]*([\d,]+(?:\.\d+)?(?:l|cr)?)/i);

			if (isOutward) {
				outwardTaxable += taxable;
				cgstOutput += cgst;
				sgstOutput += sgst;
				igstOutput += igst;
				if (!taxable && (lower.includes('export') || lower.includes('zero-rated'))) {
					const amtMatch = line.match(/₹\s*([\d,]+(?:\.\d+)?)/);
					if (amtMatch) outwardTaxable += parseIndianAmount(amtMatch[1]);
				}
				invoiceCount += 1;
			} else if (isRcm) {
				const rcmTax = cgst + sgst + igst;
				rcmLiability += rcmTax;
				if (rcmTax > 0) notes.push(`RCM u/s 9(3) cash liability detected: ₹${rcmTax.toLocaleString('en-IN')}`);
			} else if (isBlocked) {
				const blk = cgst + sgst + igst;
				blockedItc += blk;
				if (blk > 0) notes.push(`Blocked ITC u/s 17(5) excluded: ₹${blk.toLocaleString('en-IN')}`);
			} else if (isMissing2b) {
				const itcMiss =
					cgst +
					sgst +
					igst +
					extractAmountsNear(line, /itc[:\s₹]*([\d,]+(?:\.\d+)?)/i);
				if (itcMiss > 0) {
					notes.push(`Rule 36(4) / GSTR-2B mismatch flagged (excluded from eligible ITC): ₹${itcMiss.toLocaleString('en-IN')}`);
				}
			} else if (cgst + sgst + igst > 0) {
				eligibleItc += cgst + sgst + igst;
				invoiceCount += 1;
			}
		}
	}

	const grossOutputTax = igstOutput + cgstOutput + sgstOutput;
	const itcApplied = Math.min(grossOutputTax, eligibleItc);
	const netPayable = Math.max(0, grossOutputTax - itcApplied) + rcmLiability;

	// Official GSTN GSTR-3B JSON Schema representation
	const gstnJson = {
		gstin: gstin || 'UNSPECIFIED',
		ret_period: period || 'UNSPECIFIED',
		sup_details: {
			osup_det: {
				txval: outwardTaxable,
				iamt: igstOutput,
				camt: cgstOutput,
				samt: sgstOutput,
				csamt: 0
			},
			isup_rev: {
				txval: 0,
				iamt: rcmLiability,
				camt: 0,
				samt: 0,
				csamt: 0
			}
		},
		itc_elg: {
			itc_avl: [{ ty: 'OTH', iamt: eligibleItc, camt: 0, samt: 0, csamt: 0 }],
			itc_inelg: [{ ty: 'RUL', iamt: blockedItc, camt: 0, samt: 0, csamt: 0 }]
		},
		intr_ltfee: { intr_details: { iamt: 0, camt: 0, samt: 0, csamt: 0 } },
		computed_net_cash_payable: netPayable
	};

	return {
		source,
		outwardTaxable,
		igstOutput,
		cgstOutput,
		sgstOutput,
		eligibleItc,
		blockedItc,
		rcmLiability,
		netPayable,
		invoiceCount,
		notes,
		gstnJson
	};
}

export type DeterministicTdsSummary = {
	totalGrossAmount: number;
	totalTdsDeducted: number;
	totalDeposited: number;
	shortfallOrInterest: number;
	sectionRows: Array<{
		section: string;
		deducteeCount: number;
		grossAmount: number;
		tdsAmount: number;
		status: 'ok' | 'review';
	}>;
	flags: string[];
	fvuText: string;
};

export function computeDeterministicTds(
	rawInput: string,
	tan: string,
	formType: string,
	quarter: string
): DeterministicTdsSummary {
	const lines = rawInput.split('\n');
	const secMap = new Map<
		string,
		{ deducteeCount: number; grossAmount: number; tdsAmount: number; status: 'ok' | 'review' }
	>();
	const flags: string[] = [];
	let totalDeposited = 0;

	const expectedRateBySec: Record<string, number> = {
		'194C': 0.02,
		'194J': 0.1,
		'194I': 0.1,
		'194H': 0.02
	};

	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (!line) continue;
		const lower = line.toLowerCase();

		if (lower.includes('challan') && !lower.includes('due')) {
			const amtMatches = line.match(/₹\s*([\d,]+(?:\.\d+)?)/g);
			if (amtMatches && amtMatches.length > 0) {
				totalDeposited += parseIndianAmount(amtMatches[amtMatches.length - 1]);
			}
			continue;
		}

		const secMatch = line.match(/(?:sec(?:tion)?\.?\s*)(192|194[a-z])/i);
		if (!secMatch) continue;
		const section = secMatch[1].toUpperCase();

		const gross = extractAmountsNear(line, /(?:gross|paid)[:\s₹]*([\d,]+(?:\.\d+)?)/i);
		const tds = extractAmountsNear(line, /tds(?:\s*@\d+%)?(?:\s+deducted)?[:=\s₹]*([\d,]+(?:\.\d+)?)/i);

		const existing = secMap.get(section) || {
			deducteeCount: 0,
			grossAmount: 0,
			tdsAmount: 0,
			status: 'ok' as const
		};

		let rowStatus: 'ok' | 'review' = existing.status;

		if (lower.includes('missing') || lower.includes('inoperative') || lower.includes('206aa')) {
			rowStatus = 'review';
			const expected20 = Math.round(gross * 0.2);
			flags.push(
				`Sec 206AA higher TDS (20% = ₹${expected20.toLocaleString('en-IN')}) triggered for missing/inoperative PAN in ${section} line.`
			);
		} else if (gross > 0 && expectedRateBySec[section]) {
			const expected = Math.round(gross * expectedRateBySec[section]);
			if (tds > 0 && Math.abs(tds - expected) > Math.max(50, expected * 0.05)) {
				rowStatus = 'review';
				flags.push(
					`Rate variance in Sec ${section}: deducted ₹${tds.toLocaleString('en-IN')} vs standard ₹${expected.toLocaleString('en-IN')} on ₹${gross.toLocaleString('en-IN')}.`
				);
			}
		}

		secMap.set(section, {
			deducteeCount: existing.deducteeCount + 1,
			grossAmount: existing.grossAmount + gross,
			tdsAmount: existing.tdsAmount + tds,
			status: rowStatus
		});
	}

	const sectionRows = Array.from(secMap.entries()).map(([section, data]) => ({
		section: `Sec ${section}`,
		...data
	}));

	const totalGrossAmount = sectionRows.reduce((s, r) => s + r.grossAmount, 0);
	const totalTdsDeducted = sectionRows.reduce((s, r) => s + r.tdsAmount, 0);
	const shortfallOrInterest = Math.max(0, totalTdsDeducted - totalDeposited);

	if (shortfallOrInterest > 0) {
		flags.push(
			`Challan shortfall detected: ₹${shortfallOrInterest.toLocaleString('en-IN')} pending deposit (check Sec 201(1A) 1.5% p.m. interest if delayed).`
		);
	}

	const fvuLines = [
		`FH|SL1|R|${new Date().toISOString().slice(0, 10)}|1|${tan || 'TAN_MISSING'}|${formType}|${quarter}|LEDRA_FVU_PREP`,
		`BH|1|${sectionRows.reduce((s, r) => s + r.deducteeCount, 0)}|${formType}|${tan || 'TAN_MISSING'}|${totalGrossAmount.toFixed(2)}|${totalTdsDeducted.toFixed(2)}|${totalDeposited.toFixed(2)}`,
		...sectionRows.map(
			(r, i) => `DD|${i + 1}|${r.section}|${r.deducteeCount}|${r.grossAmount.toFixed(2)}|${r.tdsAmount.toFixed(2)}|${r.status.toUpperCase()}`
		)
	];

	return {
		totalGrossAmount,
		totalTdsDeducted,
		totalDeposited,
		shortfallOrInterest,
		sectionRows,
		flags,
		fvuText: fvuLines.join('\n')
	};
}

export function computeDeterministicAuditChecks(rawInput: string): string[] {
	const findings: string[] = [];
	const lower = rawInput.toLowerCase();

	// IT Act Sec 32 block depreciation check
	const openMatch = rawInput.match(/opening[:\s₹]*([\d,]+(?:\.\d+)?)/i);
	const add180Match = rawInput.match(/additions?\s*>\s*180\s*days[:\s₹]*([\d,]+(?:\.\d+)?)/i);
	const rateMatch = rawInput.match(/(?:it\s*act\s*)?(\d+)%/i);
	if (openMatch && rateMatch) {
		const opening = parseIndianAmount(openMatch[1]);
		const add180 = add180Match ? parseIndianAmount(add180Match[1]) : 0;
		const rate = parseFloat(rateMatch[1]) / 100;
		const itDep = Math.round((opening + add180) * rate);
		findings.push(
			`Verified Sec 32 IT Depreciation: Opening ₹${opening.toLocaleString('en-IN')} + Additions >180d ₹${add180.toLocaleString('en-IN')} @ ${rateMatch[1]}% = ₹${itDep.toLocaleString('en-IN')}.`
		);
	}

	// Sec 40(a)(ia) 30% disallowance check
	const tdsDefaultMatch = rawInput.match(/tds\s*(?:u\/s\s*\w+\s*)?not\s+deducted\s+on\s*₹?([\d,]+)/i);
	if (tdsDefaultMatch) {
		const baseAmt = parseIndianAmount(tdsDefaultMatch[1]);
		const disallow30 = Math.round(baseAmt * 0.3);
		findings.push(
			`Verified Sec 40(a)(ia) 30% disallowance on ₹${baseAmt.toLocaleString('en-IN')} = ₹${disallow30.toLocaleString('en-IN')}.`
		);
	}

	if (lower.includes('43b(h)') || (lower.includes('msme') && lower.includes('45'))) {
		findings.push('Flag Clause 22 / Sec 43B(h): Verify MSME Udyam registration and 45-day payment cutoff.');
	}

	if (lower.includes('36(1)(va)') || (lower.includes('pf') && lower.includes('late'))) {
		findings.push('Flag Clause 20(b) / Sec 36(1)(va): Employee PF/ESI deposited after statutory due date is 100% disallowable per Checkmate Services (SC).');
	}

	if (lower.includes('40a(3)') || (lower.includes('cash') && lower.includes('10,000'))) {
		findings.push('Flag Clause 21(d) / Sec 40A(3): Disallow cash payments > ₹10,000 unless Rule 6DD exception documented.');
	}

	return findings;
}

export type ReconInvoice = {
	gstin: string;
	invoiceNo: string;
	tax: number;
};

export type ReconRow = {
	key: string;
	gstin: string;
	invoiceNo: string;
	booksTax: number;
	gstr2bTax: number;
	diff: number;
	status: 'matched' | 'missing_in_2b' | 'only_in_2b' | 'variance';
};

export type GstReconResult = {
	summary: {
		booksCount: number;
		gstr2bCount: number;
		matchedCount: number;
		missingIn2bCount: number;
		onlyIn2bCount: number;
		varianceCount: number;
		matchedItc: number;
		missingIn2bItc: number;
		onlyIn2bItc: number;
		varianceDiff: number;
	};
	rows: ReconRow[];
	promptSummary: string;
};

function parseInvoiceList(raw: string): ReconInvoice[] {
	const trimmed = raw.trim();
	if (!trimmed) return [];

	// Try JSON (GSTN GSTR-2B format or simple array)
	if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
		try {
			const parsed = JSON.parse(trimmed);
			const b2b = parsed?.data?.docdata?.b2b || parsed?.docdata?.b2b || parsed?.b2b;
			if (Array.isArray(b2b)) {
				const out: ReconInvoice[] = [];
				for (const sup of b2b) {
					const gstin = String(sup?.ctin || '').trim().toUpperCase();
					for (const inv of sup?.inv || []) {
						const invoiceNo = String(inv?.inum || '').trim().toUpperCase();
						const tax =
							Number(inv?.igst || 0) + Number(inv?.cgst || 0) + Number(inv?.sgst || 0);
						if (invoiceNo) out.push({ gstin, invoiceNo, tax: Math.round(tax * 100) / 100 });
					}
				}
				return out;
			}
			if (Array.isArray(parsed)) {
				return parsed
					.map((r) => ({
						gstin: String(r?.gstin || r?.ctin || '').trim().toUpperCase(),
						invoiceNo: String(r?.invoiceNo || r?.inum || '').trim().toUpperCase(),
						tax: Number(
							r?.tax ??
								(Number(r?.igst || 0) + Number(r?.cgst || 0) + Number(r?.sgst || 0))
						)
					}))
					.filter((r) => r.invoiceNo);
			}
		} catch {
			// Fall back to CSV parser
		}
	}

	// Parse CSV / TSV lines: expects columns containing GSTIN, InvoiceNo, Tax (or IGST/CGST/SGST)
	const lines = trimmed
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);
	if (lines.length === 0) return [];

	const sep = lines[0].includes('\t') ? '\t' : ',';
	const firstCells = lines[0].split(sep).map((c) => c.trim().toLowerCase());
	const hasHeader = firstCells.some(
		(c) => c.includes('invoice') || c.includes('gstin') || c.includes('inum') || c.includes('tax')
	);

	let gstinIdx = 0;
	let invIdx = 1;
	let taxIdx = 2;
	let igstIdx = -1;
	let cgstIdx = -1;
	let sgstIdx = -1;

	if (hasHeader) {
		gstinIdx = firstCells.findIndex((c) => c.includes('gstin') || c.includes('ctin'));
		invIdx = firstCells.findIndex((c) => c.includes('inv') || c.includes('inum'));
		taxIdx = firstCells.findIndex(
			(c) => c === 'tax' || c === 'itc' || c.includes('total tax') || c.includes('tax_amount')
		);
		igstIdx = firstCells.findIndex((c) => c.includes('igst'));
		cgstIdx = firstCells.findIndex((c) => c.includes('cgst'));
		sgstIdx = firstCells.findIndex((c) => c.includes('sgst'));
	}

	const start = hasHeader ? 1 : 0;
	const out: ReconInvoice[] = [];

	for (let i = start; i < lines.length; i++) {
		const cols = lines[i].split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
		const gstin = gstinIdx >= 0 ? (cols[gstinIdx] || '').toUpperCase() : '';
		const invoiceNo = invIdx >= 0 ? (cols[invIdx] || '').toUpperCase() : '';
		if (!invoiceNo) continue;

		let tax = 0;
		if (igstIdx >= 0 || cgstIdx >= 0 || sgstIdx >= 0) {
			tax =
				(igstIdx >= 0 ? parseIndianAmount(cols[igstIdx] || '0') : 0) +
				(cgstIdx >= 0 ? parseIndianAmount(cols[cgstIdx] || '0') : 0) +
				(sgstIdx >= 0 ? parseIndianAmount(cols[sgstIdx] || '0') : 0);
		} else if (taxIdx >= 0) {
			tax = parseIndianAmount(cols[taxIdx] || '0');
		}

		out.push({ gstin, invoiceNo, tax });
	}

	return out;
}

export function reconcilePurchaseRegisterWith2B(
	booksRaw: string,
	gstr2bRaw: string
): GstReconResult {
	const booksList = parseInvoiceList(booksRaw);
	const gstr2bList = parseInvoiceList(gstr2bRaw);

	const makeKey = (inv: ReconInvoice) => `${inv.gstin || 'NO_GSTIN'}::${inv.invoiceNo}`;
	const booksMap = new Map<string, ReconInvoice>();
	const gstr2bMap = new Map<string, ReconInvoice>();

	for (const inv of booksList) {
		const k = makeKey(inv);
		const prev = booksMap.get(k);
		booksMap.set(k, prev ? { ...inv, tax: prev.tax + inv.tax } : inv);
	}
	for (const inv of gstr2bList) {
		const k = makeKey(inv);
		const prev = gstr2bMap.get(k);
		gstr2bMap.set(k, prev ? { ...inv, tax: prev.tax + inv.tax } : inv);
	}

	const allKeys = new Set([...booksMap.keys(), ...gstr2bMap.keys()]);
	const rows: ReconRow[] = [];

	let matchedCount = 0;
	let missingIn2bCount = 0;
	let onlyIn2bCount = 0;
	let varianceCount = 0;
	let matchedItc = 0;
	let missingIn2bItc = 0;
	let onlyIn2bItc = 0;
	let varianceDiff = 0;

	for (const key of allKeys) {
		const b = booksMap.get(key);
		const g = gstr2bMap.get(key);
		const booksTax = b?.tax ?? 0;
		const gstr2bTax = g?.tax ?? 0;
		const diff = Math.round((booksTax - gstr2bTax) * 100) / 100;
		const gstin = b?.gstin || g?.gstin || '';
		const invoiceNo = b?.invoiceNo || g?.invoiceNo || '';

		let status: ReconRow['status'];
		if (b && !g) {
			status = 'missing_in_2b';
			missingIn2bCount += 1;
			missingIn2bItc += booksTax;
		} else if (!b && g) {
			status = 'only_in_2b';
			onlyIn2bCount += 1;
			onlyIn2bItc += gstr2bTax;
		} else if (Math.abs(diff) <= 1) {
			status = 'matched';
			matchedCount += 1;
			matchedItc += gstr2bTax;
		} else {
			status = 'variance';
			varianceCount += 1;
			varianceDiff += diff;
		}

		rows.push({ key, gstin, invoiceNo, booksTax, gstr2bTax, diff, status });
	}

	const mismatchLines = rows
		.filter((r) => r.status !== 'matched')
		.slice(0, 30)
		.map(
			(r) =>
				`- ${r.gstin || 'N/A'} | Inv ${r.invoiceNo} | Books ITC ₹${r.booksTax} | GSTR-2B ITC ₹${r.gstr2bTax} | Status: ${r.status}`
		);

	const promptSummary = `GSTR-2B vs Purchase Register Reconciliation Summary:
- Matched Invoices: ${matchedCount} (Eligible ITC: ₹${matchedItc})
- Missing in GSTR-2B (Supplier GSTR-1 pending): ${missingIn2bCount} (At-risk ITC: ₹${missingIn2bItc})
- Only in GSTR-2B (Not booked in Purchase Register): ${onlyIn2bCount} (Unbooked ITC: ₹${onlyIn2bItc})
- Tax Amount Variances: ${varianceCount} (Net diff: ₹${varianceDiff})

Mismatched Invoices:
${mismatchLines.length ? mismatchLines.join('\n') : 'None — 100% matched!'}`;

	return {
		summary: {
			booksCount: booksList.length,
			gstr2bCount: gstr2bList.length,
			matchedCount,
			missingIn2bCount,
			onlyIn2bCount,
			varianceCount,
			matchedItc,
			missingIn2bItc,
			onlyIn2bItc,
			varianceDiff
		},
		rows,
		promptSummary
	};
}
