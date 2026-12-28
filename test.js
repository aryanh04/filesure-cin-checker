// Run: node test.js
const assert = require("assert");
const nic = require("./nic-data.js");
const D = require("./decoder.js");
let n = 0; const ok = (c,m)=>{assert(c,m);n++;};

// NIC coverage
ok(Object.keys(nic.NIC_DIVISIONS).length===88,"88 divisions");
ok(Object.keys(nic.NIC_SUBCLASSES).length===1304,"1304 subclasses");

// Six FileSure test CINs all valid
const tests=["U74900DL2014PTC270413","U62013MH2023PTC411571","L17110MH1973PLC019786",
 "U74999KA2015OPC082045","U85100DL1995NPL072481","U45201TG2010PTC070612"];
for(const t of tests){const r=D.decodeOne(t,nic,2026);ok(r.valid,t+" valid: "+r.errors.join(";"));}
let r=D.decodeOne(tests[0],nic,2026);
ok(r.listed==="Unlisted"&&r.state==="Delhi"&&r.year==="2014","decode fields");
ok(/professional, scientific/.test(r.industry),"74900 industry meaning via class fallback");
ok(r.parts.industry.division==="Other professional, scientific and technical activities","division 74");
r=D.decodeOne(tests[1],nic,2026);
ok(r.parts.industry.exact==="Providing software support and maintenance to the clients","62013 exact subclass");
ok(r.filesureUrl.endsWith(tests[1]),"filesure link");
r=D.decodeOne(tests[2],nic,2026); ok(r.listed==="Listed"&&/Public/.test(r.type),"listed PLC");
r=D.decodeOne(tests[3],nic,2026); ok(/One person/.test(r.type),"OPC");
r=D.decodeOne(tests[4],nic,2026); ok(/Section 8/.test(r.type),"NPL");
r=D.decodeOne(tests[5],nic,2026); ok(/Telangana/.test(r.state),"TG state");

// Messy input
ok(D.decodeOne("  u74900 dl2014 ptc270413 ",nic,2026).valid,"lowercase+spaces cleaned");

// Errors, each with exact reason, partial decode kept
r=D.decodeOne("U74900DL2014PTC27041",nic,2026); ok(!r.valid&&/21 characters/.test(r.errors[0])&&r.state==="Delhi","too short, partial");
r=D.decodeOne("U74900DL2014PTC2704133",nic,2026); ok(!r.valid,"too long");
r=D.decodeOne("X74900DL2014PTC270413",nic,2026); ok(!r.valid&&/L \(listed\) or U/.test(r.errors.join()),"bad listing");
r=D.decodeOne("U74900XX2014PTC270413",nic,2026); ok(!r.valid&&/State code/.test(r.errors.join()),"bad state");
r=D.decodeOne("U74900DL2014ZZZ270413",nic,2026); ok(!r.valid&&/Company type/.test(r.errors.join()),"bad type");
r=D.decodeOne("U74900DL2099PTC270413",nic,2026); ok(!r.valid&&/future/.test(r.errors.join()),"future year");
r=D.decodeOne("U34999DL2014PTC270413",nic,2026); ok(!r.valid&&/not in the NIC list/.test(r.errors.join()),"unknown industry division 34");
r=D.decodeOne("U74900TS2014PTC270413",nic,2026); ok(r.valid&&/variant code/.test(r.state),"variant TS code");
r=D.decodeOne("U74900OD2014SGC270413",nic,2026); ok(r.valid,"OD + SGC");
r=D.decodeOne("U74900DL2014SG2704131",nic,2026); ok(r.valid&&r.parts.type.code==="SG","SG 2-letter type");
for(const t of ["PTC","PLC","OPC","FTC","FLC","GAT","GAP","GAF","NPL","ULL","ULT","ULF","SGC","GOI"])
  ok(D.decodeOne(`U74900DL2014${t}270413`,nic,2026).valid,"type "+t);

// LLPIN
r=D.decodeOne("AAA-1234",nic,2026);
ok(r.valid&&r.kind.startsWith("LLP")&&/does not encode/.test(r.summary),"LLPIN valid + explanation");
ok(r.state==="Not encoded in LLPIN","LLPIN no invented state");
ok(D.decodeOne("aaa1234",nic,2026).valid,"LLPIN lowercase no hyphen");
ok(D.decodeOne("aaa-1234",nic,2026).cleaned==="AAA-1234","LLPIN cleaned");
r=D.decodeOne("AAB123",nic,2026); ok(!r.valid&&r.errors.length>=1,"LLPIN too short");
r=D.decodeOne("12A-1234",nic,2026); ok(!r.valid,"LLPIN bad start");
r=D.decodeOne("",nic,2026); ok(!r.valid,"empty");

// Bulk: counts, blank lines, cap
r=D.decodeBulk("U74900DL2014PTC270413\n\nAAA-1234\nBAD!!\nL17110MH1973PLC019786",nic,2026);
ok(r.counts.total===4&&r.counts.valid===3&&r.counts.invalid===1,"bulk counts "+JSON.stringify(r.counts));
ok(r.counts.companies===2&&r.counts.llps===1,"bulk kinds");
r=D.decodeBulk(Array(250).fill("AAA-1234").join("\n"),nic,2026);
ok(r.capped&&r.results.length===200&&r.totalGiven===250,"cap 200");
r=D.decodeBulk("",nic,2026); ok(r.counts.total===0,"bulk empty");
r=D.decodeBulk("x".repeat(5000),nic,2026); ok(!r.results[0].valid,"very long line no crash");

// CSV
const csv=D.toCSV(D.decodeBulk("U74900DL2014PTC270413\nAAA-1234",nic,2026).results);
ok(csv.split("\n").length===3&&csv.includes('"Valid format"'),"csv rows");

console.log(`All ${n} tests passed.`);

// Part 2 review additions
r=D.decodeOne("U74900CG2014PTC270413",nic,2026); ok(r.valid&&/Chhattisgarh/.test(r.state),"CG variant state");
r=D.decodeOne("U74900UK2014SGC270413",nic,2026); ok(r.valid&&/Uttarakhand/.test(r.state)&&/State Government/.test(r.type),"UK variant + SGC state govt");
r=D.decodeOne("U74900UT2014GOI270413",nic,2026); ok(r.valid&&/Government of India/.test(r.type),"UT variant + GOI");
r=D.decodeOne("U74900",nic,2026); ok(!r.valid&&r.kind.startsWith("Company")&&/21 characters/.test(r.errors.join()),"short CIN fragment routed to CIN");
r=D.decodeOne("AAA-123456",nic,2026); ok(!r.valid&&r.kind.startsWith("LLP"),"long LLPIN routed to LLP");
r=D.decodeOne("U74900DL2014PTC000000",nic,2026); ok(!r.valid&&/all zeros/.test(r.errors.join()),"zero registration invalid");
r=D.decodeOne("U74900DL2014PTC27041A",nic,2026); ok(!r.valid&&/registration number/.test(r.errors.join()),"letter in registration");
r=D.decodeOne("U7490ADL2014PTC270413",nic,2026); ok(!r.valid&&/industry/.test(r.errors.join()),"letter in industry");
r=D.decodeOne("U74900DL20A4PTC270413",nic,2026); ok(!r.valid&&/year/.test(r.errors.join()),"letter in year");
r=D.decodeOne("U74900DL1799PTC270413",nic,2026); ok(!r.valid&&/too old/.test(r.errors.join()),"year too old");
r=D.decodeOne("aaa-0000",nic,2026); ok(r.valid&&r.warnings.length>=1,"LLPIN 0000 warning");
ok(D.toCSV([{input:"=2+2",cleaned:"",kind:"Unknown",valid:false,listed:"",state:"",year:"",type:"",industry:"",summary:null,errors:["x"],warnings:[],filesureUrl:""}]).includes("'=2+2"),"csv formula guard");
console.log(`Part 2 total: ${n} tests passed.`);

// Part 5 additions
ok(D.decodeBulk("U74900DL2014PTC270413,\nAAA-1234;",nic,2026).counts.valid===2,"trailing comma/semicolon cleaned in bulk");
ok(!D.decodeOne("U74900DL2027PTC000001",nic,2026).valid,"future year invalid");
console.log("Part 5 total: "+n+" tests passed.");
