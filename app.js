// UI only. All checking logic lives in decoder.js.
(function () {
  const $ = id => document.getElementById(id);
  const nic = { NIC_DIVISIONS, NIC_GROUPS, NIC_CLASSES, NIC_SUBCLASSES };
  let last = null;

  const EXAMPLES = [
    "U74900DL2014PTC270413","U62013MH2023PTC411571","L17110MH1973PLC019786",
    "U74999KA2015OPC082045","U85100DL1995NPL072481","U45201TG2010PTC070612",
    "AAA-1234","u74900dl2014ptc270413","U74900XX2099ZZZ270413","AAB123","not-a-number"
  ].join("\n");

  function short(s){s=String(s==null?"":s);return s.length>80?s.slice(0,80)+"… ("+s.length+" characters)":s;}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

  function partsRows(r){
    const labels={listing:"Listed / unlisted",industry:"Industry (NIC)",state:"State",year:"Incorporation year",
      type:"Company type",registration:"Registration number",series:"Letter series",number:"Number"};
    return Object.entries(r.parts).map(([k,p])=>{
      let meaning=p.meaning;
      if(k==="industry"){
        meaning = `${p.meaning}` + (p.division && p.matchedAt!=="division" ? ` — division ${p.divisionCode}: ${p.division}` : "")
          + (p.exact ? "" : ` (matched at ${p.matchedAt} level)`);
      }
      return `<tr><th>${esc(labels[k]||k)}</th><td><code>${esc(p.code)}</code></td><td>${esc(meaning)}</td></tr>`;
    }).join("");
  }

  function render(out){
    last = out;
    const c = out.counts;
    $("resultsSection").hidden = false;
    $("summary").innerHTML =
      `<span class="chip">${c.total} checked</span>` +
      `<span class="chip ok">${c.valid} valid format</span>` +
      `<span class="chip bad">${c.invalid} invalid</span>` +
      `<span class="chip">${c.companies} companies (CIN)</span>` +
      `<span class="chip">${c.llps} LLPs (LLPIN)</span>`;
    $("notice").textContent = out.capped
      ? `You pasted ${out.totalGiven} lines. Only the first ${out.maxLines} were checked — split the rest into another batch.`
      : "";
    $("results").innerHTML = out.results.map(r => `
      <article class="result ${r.valid?"":"invalid"}">
        <div class="result-top"><h3><code>${esc(short(r.cleaned||r.input))}</code></h3>
          <span class="badge ${r.valid?"ok":"bad"}">${r.valid?"Valid format":"Invalid"}</span></div>
        <p class="kind">${esc(r.kind)}${r.input!==r.cleaned?` · you typed: ${esc(short(r.input))}`:""}</p>
        ${r.summary?`<p class="summary-text">${esc(r.summary)}</p>`:""}
        ${r.errors.length?`<div class="errors"><strong>What is wrong:</strong><ul>${r.errors.map(e=>`<li>${esc(e)}</li>`).join("")}</ul></div>`:""}
        ${r.warnings.length?`<div class="warnings"><strong>Note:</strong><ul>${r.warnings.map(w=>`<li>${esc(w)}</li>`).join("")}</ul></div>`:""}
        <dl class="facts">
          <div><dt>Company or LLP</dt><dd>${esc(r.kind)}</dd></div>
          <div><dt>Listed / unlisted</dt><dd>${esc(r.listed||"—")}</dd></div>
          <div><dt>State</dt><dd>${esc(r.state||"—")}</dd></div>
          <div><dt>Year</dt><dd>${esc(r.year||"—")}</dd></div>
          <div><dt>Type</dt><dd>${esc(r.type||"—")}</dd></div>
        </dl>
        ${Object.keys(r.parts).length?`<details><summary>Extra detail: each part explained, including industry</summary>
          <table class="parts"><tbody>${partsRows(r)}</tbody></table>
          ${r.filesureUrl?`<p><a href="${esc(r.filesureUrl)}" target="_blank" rel="noopener">View this company on FileSure</a></p>`:""}</details>`:""}
      </article>`).join("");
  }

  function check(){
    const text = $("input").value;
    if (!text.trim()){ $("notice").textContent="Paste at least one CIN or LLPIN first — or tap “Try examples”.";
      $("resultsSection").hidden=true; return; }
    render(CinDecoder.decodeBulk(text, nic));
    $("resultsSection").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
  }

  async function copyText(t,msg){
    try{ await navigator.clipboard.writeText(t); $("notice").textContent=msg; }
    catch(e){ $("notice").textContent="Copy was blocked by the browser. Use Download CSV instead."; }
  }

  $("check").addEventListener("click",check);
  $("examples").addEventListener("click",()=>{$("input").value=EXAMPLES;check();});
  $("clear").addEventListener("click",()=>{$("input").value="";$("resultsSection").hidden=true;$("notice").textContent="";$("input").focus();});
  $("input").addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter")check();});
  $("copyCsv").addEventListener("click",()=>last&&copyText(CinDecoder.toCSV(last.results),"Results copied as CSV. Paste into Excel or Sheets."));
  $("copySummary").addEventListener("click",()=>last&&copyText(
    last.results.map(r=>`${r.cleaned} — ${r.valid?"Valid format":"Invalid"} — ${r.valid?r.summary:r.errors.join(" ")}`).join("\n"),
    "Summary copied."));
  $("downloadCsv").addEventListener("click",()=>{
    if(!last)return;
    const blob=new Blob([CinDecoder.toCSV(last.results)],{type:"text/csv"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);
    a.download="cin-llpin-check.csv";a.click();URL.revokeObjectURL(a.href);
  });
})();
