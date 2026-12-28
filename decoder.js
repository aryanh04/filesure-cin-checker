// Pure decoder logic. No DOM here, so Node tests can import it.
(function (root) {
  const STATES = {
    AN:"Andaman and Nicobar Islands",AP:"Andhra Pradesh",AR:"Arunachal Pradesh",AS:"Assam",
    BR:"Bihar",CH:"Chandigarh",CT:"Chhattisgarh",DD:"Daman and Diu",DL:"Delhi",DN:"Dadra and Nagar Haveli",
    GA:"Goa",GJ:"Gujarat",HP:"Himachal Pradesh",HR:"Haryana",JH:"Jharkhand",JK:"Jammu and Kashmir",
    KA:"Karnataka",KL:"Kerala",LA:"Ladakh",LD:"Lakshadweep",MH:"Maharashtra",ML:"Meghalaya",
    MN:"Manipur",MP:"Madhya Pradesh",MZ:"Mizoram",NL:"Nagaland",OR:"Odisha",PB:"Punjab",
    PY:"Puducherry",RJ:"Rajasthan",SK:"Sikkim",TG:"Telangana",TN:"Tamil Nadu",TR:"Tripura",
    UA:"Uttarakhand",UP:"Uttar Pradesh",WB:"West Bengal",
    // Older codes still seen on CINs issued earlier
    TS:"Telangana (variant code TS)",UR:"Uttarakhand (variant code UR)",OD:"Odisha (variant code OD)",
    CG:"Chhattisgarh (variant code CG)",UK:"Uttarakhand (variant code UK)",UT:"Uttarakhand (variant code UT)"
  };
  const TYPES = {
    PTC:"Private limited company",PLC:"Public limited company",OPC:"One person company",
    FTC:"Private company that is a subsidiary of a foreign company",FLC:"Financial lease company (public)",
    GAT:"General association company (private, limited by guarantee)",GAP:"General association company (public, limited by guarantee)",
    GAF:"Foreign company limited by guarantee",NPL:"Section 8 company — not for profit",
    ULL:"Public company with unlimited liability",ULT:"Private company with unlimited liability",ULF:"Foreign unlimited company",
    SG:"Private company, special category",SGC:"Company owned by a State Government",
    GOI:"Company owned by the Government of India"
  };

  function nicLookup(code, nic) {
    nic = nic || {};
    const sub = nic.NIC_SUBCLASSES || {}, cls = nic.NIC_CLASSES || {},
          grp = nic.NIC_GROUPS || {}, div = nic.NIC_DIVISIONS || {};
    const divisionCode = code.slice(0,2);
    const result = { code, divisionCode, division: div[divisionCode] || null,
                     exact:null, classCode:code.slice(0,4), className:cls[code.slice(0,4)]||null,
                     groupCode:code.slice(0,3), groupName:grp[code.slice(0,3)]||null, matchedAt:null, meaning:null };
    if (sub[code]) { result.exact=sub[code]; result.matchedAt="sub-class"; result.meaning=sub[code]; }
    else if (result.className) { result.matchedAt="class"; result.meaning=result.className; }
    else if (result.groupName) { result.matchedAt="group"; result.meaning=result.groupName; }
    else if (result.division) { result.matchedAt="division"; result.meaning=result.division; }
    return result;
  }

  function decodeCIN(raw, nic, nowYear) {
    const input = String(raw == null ? "" : raw);
    const cleaned = input.replace(/[\s-]/g,"").toUpperCase();
    const errors=[], warnings=[], parts={};
    const yearNow = nowYear || new Date().getFullYear();
    if (cleaned.length !== 21)
      errors.push(`A CIN has 21 characters. This has ${cleaned.length}. Check for missing or extra characters.`);
    // Decode whatever positions exist, even when length is wrong, so user sees partial reading.
    const listing = cleaned[0] || "";
    if (listing === "L") parts.listing = {code:"L", meaning:"Listed — shares listed on a stock exchange"};
    else if (listing === "U") parts.listing = {code:"U", meaning:"Unlisted — shares not listed on a stock exchange"};
    else if (listing) errors.push(`First character should be L (listed) or U (unlisted). Found “${listing}”.`);

    const industry = cleaned.slice(1,6);
    if (industry) {
      if (!/^\d{5}$/.test(industry)) errors.push(`Characters 2–6 should be the 5-digit industry (NIC) code. Found “${industry}”.`);
      else {
        const n = nicLookup(industry, nic); parts.industry = n;
        if (!n.division) errors.push(`Industry code ${industry} is not in the NIC list — division ${n.divisionCode} does not exist. Check the digits.`);
        else if (!n.exact) warnings.push(`Exact 5-digit code ${industry} is not a NIC-2008 sub-class, so the wider ${n.matchedAt} meaning is shown. Many older CINs work this way.`);
      }
    }
    const state = cleaned.slice(6,8);
    if (state) {
      if (STATES[state]) parts.state = {code:state, meaning:STATES[state]};
      else errors.push(`State code “${state}” (characters 7–8) is not a known state code.`);
    }
    const year = cleaned.slice(8,12);
    if (year) {
      if (!/^\d{4}$/.test(year)) errors.push(`Characters 9–12 should be the 4-digit incorporation year. Found “${year}”.`);
      else {
        const y = Number(year); parts.year = {code:year, meaning:`Incorporated in ${y}`};
        if (y > yearNow) errors.push(`Incorporation year ${y} is in the future. Check the year digits.`);
        if (y < 1800) errors.push(`Incorporation year ${y} looks too old to be correct. Check the year digits.`);
      }
    }
    // Company type: normally 3 letters + 6-digit registration. SG is a 2-letter
    // special-category code, so allow SG followed by a 7-digit registration number.
    let type = cleaned.slice(12,15), reg = cleaned.slice(15,21);
    if (cleaned.slice(12,14) === "SG" && /^\d{7}$/.test(cleaned.slice(14,21))) {
      type = "SG"; reg = cleaned.slice(14,21);
    }
    if (type) {
      if (TYPES[type]) parts.type = {code:type, meaning:TYPES[type]};
      else errors.push(`Company type code “${type}” (characters 13–15) is not a known type such as PTC or PLC.`);
    }
    if (reg) {
      if (!/^\d+$/.test(reg)) errors.push(`Last characters should be the numeric registration number. Found “${reg}”.`);
      else if (/^0+$/.test(reg)) errors.push("Registration number cannot be all zeros. Check the last digits.");
      else parts.registration = {code:reg, meaning:`Registration number ${reg} with the Registrar of Companies`};
    }
    const valid = errors.length === 0;
    const summary = valid
      ? `${parts.listing.meaning.split(" — ")[0]} ${parts.type.meaning.toLowerCase()}, registered in ${parts.state.meaning.replace(/ \((?:old|variant) code.*\)/,"")}, incorporated ${parts.year.code}.`
      : null;
    return { input:input.trim(), cleaned, kind:"Company (CIN)", valid, errors, warnings, parts, summary,
             listed: parts.listing ? parts.listing.meaning.split(" — ")[0] : "",
             state: parts.state ? parts.state.meaning : "", year: parts.year ? parts.year.code : "",
             type: parts.type ? parts.type.meaning : "",
             industry: parts.industry ? parts.industry.meaning : "",
             filesureUrl: valid ? `https://www.filesure.in/company/${cleaned}` : "" };
  }

  function decodeLLPIN(raw) {
    const input = String(raw == null ? "" : raw).trim();
    const compact = input.replace(/\s/g,"").toUpperCase();
    const errors=[], warnings=[];
    let letters="", digits="", cleaned=compact;
    const m = compact.match(/^([A-Z]{3})-?(\d{4})$/);
    if (m) { letters=m[1]; digits=m[2]; cleaned=`${letters}-${digits}`;
      if (!compact.includes("-")) warnings.push("Written without the hyphen. The usual written form is AAA-1234.");
      if (digits === "0000") warnings.push("Number 0000 looks unusual for an LLPIN. Check it in MCA master data.");
    } else {
      if (!/^[A-Z]{3}/.test(compact)) errors.push("An LLPIN starts with 3 letters, like AAA-1234.");
      else if (!/\d{4}$/.test(compact)) errors.push("An LLPIN ends with 4 digits, like AAA-1234.");
      else errors.push("An LLPIN looks like AAA-1234: 3 letters, a hyphen, then 4 digits (7 letters/digits, 8 characters with the hyphen).");
      if (compact.replace(/-/g,"").length !== 7)
        errors.push(`An LLPIN has 7 letters/digits. This has ${compact.replace(/-/g,"").length}.`);
    }
    const valid = errors.length === 0;
    return { input, cleaned, kind:"LLP (LLPIN)", valid, errors, warnings,
      parts: valid ? { series:{code:letters,meaning:"Letter series allotted by the Registrar"},
                       number:{code:digits,meaning:"Number within that series"} } : {},
      summary: valid ? "Limited liability partnership. An LLPIN is only a serial number: it does not encode listed/unlisted, state, year or type. Look it up in MCA master data to see those facts." : null,
      listed:"Not encoded in LLPIN", state:"Not encoded in LLPIN", year:"Not encoded in LLPIN",
      type:"Limited liability partnership", industry:"Not encoded in LLPIN", filesureUrl:"" };
  }

  function decodeOne(raw, nic, nowYear) {
    const compact = String(raw == null ? "" : raw).replace(/\s/g,"").toUpperCase();
    if (!compact) return { input:"", cleaned:"", kind:"Empty", valid:false,
      errors:["This line is empty."], warnings:[], parts:{}, summary:null,
      listed:"",state:"",year:"",type:"",industry:"",filesureUrl:"" };
    if (/[^A-Z0-9-]/.test(compact)) return { input:String(raw).trim(), cleaned:compact, kind:"Unknown", valid:false,
      errors:["This does not look like a CIN (21 characters) or an LLPIN (AAA-1234). It contains characters other than letters, digits and a hyphen."],
      warnings:[], parts:{}, summary:null, listed:"",state:"",year:"",type:"",industry:"",filesureUrl:"" };
    // Route by shape: 3 letters + digits (hyphen optional) is LLPIN-like at any
    // digit count, so AAA-123456 gets an LLPIN message, not a CIN message.
    // Anything starting L/U followed by a digit is CIN-like, even if short,
    // so U74900 gets a CIN length message, not an LLPIN message.
    if (/^[A-Z]{3}-?\d*$/.test(compact) && !/^[LU]\d/.test(compact)) return decodeLLPIN(raw);
    if (compact.replace(/-/g,"").length <= 8 && !/^[LU]\d/.test(compact)) return decodeLLPIN(raw);
    return decodeCIN(raw, nic, nowYear);
  }

  const MAX_LINES = 200;
  function decodeBulk(text, nic, nowYear) {
    const all = String(text == null ? "" : text).split(/\r?\n/);
    const nonEmpty = all.filter(l => l.trim() !== "");
    const capped = nonEmpty.length > MAX_LINES;
    const lines = nonEmpty.slice(0, MAX_LINES).map(l => l.trim().replace(/[,;]+$/, ""));
    const results = lines.map(l => decodeOne(l, nic, nowYear));
    return { results, totalGiven: nonEmpty.length, capped, maxLines: MAX_LINES,
      counts: { total: results.length,
        valid: results.filter(r=>r.valid).length,
        invalid: results.filter(r=>!r.valid).length,
        companies: results.filter(r=>r.kind.startsWith("Company")).length,
        llps: results.filter(r=>r.kind.startsWith("LLP")).length } };
  }

  function toCSV(results) {
    const esc = v => { let t=String(v==null?"":v); if (/^[=+\-@\t\r]/.test(t)) t="'"+t; return `"${t.replace(/"/g,'""')}"`; };
    const head = ["Input","Cleaned","Kind","Valid","Listed/Unlisted","State","Year","Company type","Industry","Summary / errors","FileSure link"];
    const rows = results.map(r => [r.input,r.cleaned,r.kind,r.valid?"Valid format":"Invalid",r.listed,r.state,r.year,r.type,r.industry,
      r.valid ? (r.summary + (r.warnings.length?" Note: "+r.warnings.join(" "):"")) : r.errors.join(" "), r.filesureUrl].map(esc).join(","));
    return [head.map(esc).join(","), ...rows].join("\n");
  }

  const api = { STATES, TYPES, nicLookup, decodeCIN, decodeLLPIN, decodeOne, decodeBulk, toCSV, MAX_LINES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.CinDecoder = api;
})(typeof window !== "undefined" ? window : globalThis);
