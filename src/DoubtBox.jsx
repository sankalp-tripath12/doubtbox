import { useState, useEffect, useRef, useCallback } from "react";

// ── Claude API ────────────────────────────────────────────────────────────
async function claude(messages, system = "") {
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system, messages }),
    });
    const d = await r.json();
    return d.content?.[0]?.text || "";
  } catch { return ""; }
}

// ── Store ─────────────────────────────────────────────────────────────────
const DB = { sessions: {} };
let _pid = 0;
const genCode = () => Math.floor(1000 + Math.random() * 9000).toString();

// ── Poll presets ──────────────────────────────────────────────────────────
const PRESETS = [
  { id:"yn",   icon:"✅", label:"Yes / No",           opts:[{e:"✅",l:"Yes"},{e:"❌",l:"No"}],             clrs:["#22c55e","#ef4444"] },
  { id:"ad",   icon:"🤝", label:"Agree / Disagree",   opts:[{e:"🤝",l:"Agree"},{e:"🚫",l:"Disagree"}],    clrs:["#3b82f6","#f59e0b"] },
  { id:"tb",   icon:"👍", label:"Got it / Need more", opts:[{e:"👍",l:"Got it!"},{e:"👎",l:"Need more"}],  clrs:["#22c55e","#ef4444"] },
  { id:"ez",   icon:"⭐", label:"Easy/Med/Hard",       opts:[{e:"🟢",l:"Easy"},{e:"🟡",l:"Medium"},{e:"🔴",l:"Hard"}], clrs:["#22c55e","#f59e0b","#ef4444"] },
  { id:"abc",  icon:"🔤", label:"A / B / C",           opts:[{e:"🅰️",l:"A"},{e:"🅱️",l:"B"},{e:"🅾️",l:"C"}], clrs:["#3b82f6","#8b5cf6","#06b6d4"] },
  { id:"cust", icon:"✏️", label:"Custom",              opts:[],                                             clrs:["#3b82f6","#22c55e","#f59e0b","#ef4444"] },
];

const REACTIONS = [
  { e:"💡", l:"New to me" },
  { e:"⚡", l:"Interesting" },
  { e:"❓", l:"Needs more" },
  { e:"👏", l:"Clear!" },
];

// ══════════════════════════════════════════════════════════════════════════
// CSS
// ══════════════════════════════════════════════════════════════════════════
const TEACHER_CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap');
.t-root{min-height:100vh;background:#060b14;color:#e2e8f0;font-family:'DM Sans',sans-serif;position:relative;overflow-x:hidden;}
.t-root::before{content:'';position:fixed;inset:0;pointer-events:none;
  background:radial-gradient(ellipse 80% 60% at 0% 0%,#0f2a5020,transparent),
             radial-gradient(ellipse 60% 50% at 100% 100%,#0a1f0a18,transparent),
             radial-gradient(ellipse 40% 30% at 50% 50%,#1a2f5010,transparent);z-index:0;}
.t-wrap{position:relative;z-index:1;max-width:1200px;margin:0 auto;padding:20px 16px;}

/* header */
.t-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;gap:12px;flex-wrap:wrap;padding:16px 20px;background:#0d1a2e;border:1px solid #1e3a5f;border-radius:16px;}
.t-brand{display:flex;align-items:center;gap:10px;}
.t-logo{width:36px;height:36px;background:linear-gradient(135deg,#3b82f6,#6366f1);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 0 20px #3b82f630;}
.t-name{font-size:20px;font-weight:800;letter-spacing:-0.5px;}
.t-name span{color:#3b82f6;}
.code-pill{display:flex;align-items:center;gap:10px;background:#0a1628;border:1.5px solid #3b82f640;border-radius:50px;padding:8px 18px;}
.code-val{font-family:'JetBrains Mono',monospace;font-size:24px;font-weight:700;color:#3b82f6;letter-spacing:6px;}
.ldot{width:8px;height:8px;border-radius:50%;background:#22c55e;animation:ldpulse 1.5s infinite;flex-shrink:0;}
@keyframes ldpulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(1.5)}}
.t-btn{padding:9px 18px;border-radius:10px;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:13px;font-weight:700;transition:all .2s;}
.t-btn-blue{background:#3b82f6;color:#fff;}
.t-btn-blue:hover{background:#2563eb;transform:translateY(-1px);box-shadow:0 6px 20px #3b82f640;}
.t-btn-ghost{background:transparent;color:#64748b;border:1.5px solid #1e3a5f;}
.t-btn-ghost:hover{border-color:#3b82f6;color:#e2e8f0;}
.t-btn-red{background:#ef444415;color:#ef4444;border:1.5px solid #ef444430;}
.t-btn-red:hover{background:#ef4444;color:#fff;}
.t-btn-green{background:#22c55e15;color:#22c55e;border:1.5px solid #22c55e30;}
.t-btn-green:hover{background:#22c55e;color:#fff;}
.t-btn-sm{padding:6px 12px;font-size:12px;border-radius:8px;}

/* stats */
.t-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px;}
.t-stat{background:#0d1a2e;border:1.5px solid #1e3a5f;border-radius:14px;padding:14px 16px;position:relative;overflow:hidden;}
.t-stat::before{content:'';position:absolute;top:0;left:0;right:0;height:2px;}
.t-stat-v{font-size:32px;font-weight:800;line-height:1;letter-spacing:-1px;}
.t-stat-l{color:#475569;font-size:11px;margin-top:4px;font-weight:600;text-transform:uppercase;letter-spacing:.6px;}

/* confusion bar */
.cbar-panel{background:#0d1a2e;border:1.5px solid #1e3a5f;border-radius:16px;padding:18px 20px;margin-bottom:14px;}
.panel-hd{font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:1.2px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:6px;}
.seg-bar{display:flex;height:20px;border-radius:999px;overflow:hidden;gap:2px;background:#060b14;}
.seg{height:100%;border-radius:999px;transition:flex .7s cubic-bezier(.4,0,.2,1);}
.cbar-labels{display:flex;justify-content:space-between;font-size:11px;color:#475569;margin-top:6px;}

/* grid */
.t-grid{display:grid;grid-template-columns:1.2fr 1fr;gap:14px;margin-bottom:14px;}
@media(max-width:740px){.t-grid{grid-template-columns:1fr;}}
.t-panel{background:#0d1a2e;border:1.5px solid #1e3a5f;border-radius:16px;padding:18px 20px;}

/* launcher */
.launcher{background:linear-gradient(135deg,#0d1e38,#0a1628);border:1.5px solid #3b82f630;border-radius:18px;padding:20px;margin-bottom:14px;position:relative;overflow:hidden;}
.launcher::before{content:'';position:absolute;top:0;left:0;right:0;height:2.5px;background:linear-gradient(90deg,#3b82f6,#8b5cf6,#06b6d4);}
.launcher-title{font-size:16px;font-weight:800;margin-bottom:2px;}
.launcher-sub{font-size:12px;color:#64748b;margin-bottom:16px;}
.pst-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px;}
@media(max-width:500px){.pst-grid{grid-template-columns:repeat(2,1fr);}}
.pst{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border-radius:11px;border:1.5px solid #1e3a5f;background:#060b14;color:#64748b;cursor:pointer;font-family:'DM Sans',sans-serif;transition:all .2s;}
.pst .pe{font-size:18px;}
.pst .pl{font-size:10px;font-weight:700;text-align:center;}
.pst:hover,.pst.on{border-color:#3b82f6;background:#3b82f610;color:#3b82f6;}
.opt-prev{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;}
.opt-pip{display:flex;align-items:center;gap:5px;padding:6px 11px;border-radius:8px;background:#060b14;border:1.5px solid #1e3a5f;font-size:13px;font-weight:700;}
.t-inp{background:#060b14;border:1.5px solid #1e3a5f;border-radius:10px;padding:11px 14px;color:#e2e8f0;font-family:'DM Sans',sans-serif;font-size:14px;outline:none;transition:all .2s;width:100%;}
.t-inp:focus{border-color:#3b82f6;box-shadow:0 0 0 3px #3b82f620;}
.t-inp::placeholder{color:#475569;}
.launch-btn{width:100%;padding:13px;font-size:15px;font-weight:800;border-radius:12px;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff;transition:all .25s;box-shadow:0 4px 20px #3b82f630;letter-spacing:.2px;margin-top:10px;}
.launch-btn:hover{transform:translateY(-2px);box-shadow:0 8px 28px #3b82f650;}
.launch-btn:disabled{opacity:.4;cursor:not-allowed;transform:none;}
.cust-row{display:flex;gap:7px;margin-bottom:7px;}
.cust-row .t-inp{flex:1;padding:9px 12px;font-size:13px;}

/* poll result card */
.prc{border-radius:16px;padding:18px 20px;margin-bottom:12px;position:relative;overflow:hidden;animation:fadeup .3s ease;}
.prc.live{background:linear-gradient(135deg,#0f2040,#0a1628);border:1.5px solid #3b82f650;}
.prc.done{background:#080e1a;border:1.5px solid #1e3a5f;}
.prc::before{content:'';position:absolute;top:0;left:0;right:0;height:2px;}
.prc.live::before{background:linear-gradient(90deg,#3b82f6,#6366f1);}
.prc.done::before{background:#1e3a5f;}
@keyframes fadeup{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.live-badge{display:inline-flex;align-items:center;gap:5px;background:#3b82f620;color:#3b82f6;font-size:10px;font-weight:800;padding:3px 10px;border-radius:20px;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px;}
.prc-q{font-size:16px;font-weight:700;margin-bottom:14px;}
.rrow{display:flex;align-items:center;gap:8px;margin-bottom:8px;}
.re{font-size:18px;width:26px;text-align:center;flex-shrink:0;}
.rl{font-size:12px;font-weight:700;width:78px;flex-shrink:0;}
.rtrack{flex:1;background:#060b14;border-radius:999px;height:12px;overflow:hidden;}
.rfill{height:100%;border-radius:999px;transition:width .5s cubic-bezier(.4,0,.2,1);}
.rpct{font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;width:32px;text-align:right;flex-shrink:0;}
.rcnt{font-size:11px;color:#475569;width:20px;text-align:right;flex-shrink:0;}
.prc-foot{display:flex;align-items:center;justify-content:space-between;margin-top:12px;padding-top:12px;border-top:1px solid #1e3a5f;gap:8px;flex-wrap:wrap;}
.prc-tot{font-size:12px;color:#475569;}

/* doubts */
.d-list{display:flex;flex-direction:column;gap:8px;max-height:280px;overflow-y:auto;}
.d-list::-webkit-scrollbar{width:3px;}
.d-list::-webkit-scrollbar-thumb{background:#1e3a5f;border-radius:3px;}
.d-card{background:#060b14;border:1.5px solid #1e3a5f;border-radius:11px;padding:11px 13px;animation:fadeup .3s ease;}
.d-chips{display:flex;gap:5px;margin-bottom:7px;flex-wrap:wrap;}
.chip{font-size:10px;border-radius:5px;padding:2px 7px;font-weight:700;}
.chip-b{background:#3b82f620;color:#3b82f6;}
.chip-y{background:#f59e0b20;color:#f59e0b;}
.chip-g{background:#22c55e20;color:#22c55e;}
.chip-r{background:#ef444420;color:#ef4444;}
.d-txt{font-size:12px;color:#94a3b8;line-height:1.5;}
.d-meta{display:flex;align-items:center;gap:8px;margin-top:6px;}
.upvote-btn{display:flex;align-items:center;gap:4px;background:#3b82f610;color:#3b82f6;border:1px solid #3b82f630;border-radius:6px;padding:3px 8px;font-size:11px;font-weight:700;cursor:pointer;font-family:'DM Sans',sans-serif;transition:all .2s;}
.upvote-btn:hover{background:#3b82f620;}
.fire-badge{font-size:11px;color:#f59e0b;font-weight:700;}
.resolve-btn{font-size:11px;color:#22c55e;cursor:pointer;background:none;border:none;font-family:'DM Sans',sans-serif;font-weight:700;}

/* reactions */
.rxn-row{display:flex;gap:8px;flex-wrap:wrap;}
.rxn-pill{display:flex;align-items:center;gap:5px;background:#060b14;border:1.5px solid #1e3a5f;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:600;}
.rxn-cnt{font-family:'JetBrains Mono',monospace;font-size:13px;color:#3b82f6;font-weight:700;}

/* heatmap */
.hmap{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;}
.hcell{border-radius:9px;padding:9px 6px;text-align:center;transition:all .4s;}

/* hist */
.hi{background:#060b14;border:1.5px solid #1e3a5f;border-radius:10px;padding:10px 13px;margin-bottom:7px;cursor:pointer;transition:border-color .2s;}
.hi:hover{border-color:#2e4a6f;}
.hi-q{font-size:12px;font-weight:700;margin-bottom:3px;}
.hi-m{font-size:10px;color:#475569;}

/* report modal */
.modal-overlay{position:fixed;inset:0;background:#000000cc;z-index:1000;display:flex;align-items:center;justify-content:center;padding:20px;animation:fadeIn .2s ease;}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
.modal{background:#0d1a2e;border:1.5px solid #1e3a5f;border-radius:20px;padding:28px;max-width:560px;width:100%;max-height:80vh;overflow-y:auto;animation:slideUp .3s ease;}
@keyframes slideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
.modal::-webkit-scrollbar{width:4px;}
.modal::-webkit-scrollbar-thumb{background:#1e3a5f;border-radius:4px;}
.modal-title{font-size:20px;font-weight:800;margin-bottom:4px;}
.modal-sub{font-size:13px;color:#64748b;margin-bottom:20px;}
.report-section{background:#060b14;border:1px solid #1e3a5f;border-radius:12px;padding:14px;margin-bottom:12px;}
.report-section-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#64748b;margin-bottom:10px;}
.report-item{font-size:13px;color:#94a3b8;line-height:1.6;margin-bottom:4px;}

/* spinner */
.spin{width:12px;height:12px;border:2px solid #8b5cf640;border-top-color:#8b5cf6;border-radius:50%;animation:_spin .6s linear infinite;}
@keyframes_spin{to{transform:rotate(360deg)}}
@keyframes _spin{to{transform:rotate(360deg)}}

/* toast */
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);padding:10px 22px;border-radius:12px;font-weight:700;font-size:13px;z-index:9999;animation:tup .3s ease;white-space:nowrap;font-family:'DM Sans',sans-serif;}
.tg{background:#22c55e;color:#fff;}
.tr{background:#ef4444;color:#fff;}
.tb{background:#3b82f6;color:#fff;}
@keyframes tup{from{opacity:0;transform:translateX(-50%) translateY(12px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
.empty{text-align:center;color:#475569;font-size:13px;padding:24px 0;}
`;

const STUDENT_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap');
.s-root{min-height:100vh;background:#fdf6ec;color:#2d2010;font-family:'Nunito',sans-serif;position:relative;}
.s-root::before{content:'';position:fixed;inset:0;pointer-events:none;z-index:0;
  background:radial-gradient(ellipse 80% 50% at 20% 0%,#f5e6d020,transparent),
             radial-gradient(ellipse 60% 40% at 80% 100%,#dff0e820,transparent);}
.s-wrap{position:relative;z-index:1;max-width:480px;margin:0 auto;padding:20px 16px 40px;}

/* header */
.s-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;padding:14px 16px;background:#fff;border:1.5px solid #f0e0c8;border-radius:16px;box-shadow:0 2px 12px #c1440e10;}
.s-logo{display:flex;align-items:center;gap:8px;}
.s-logo-box{width:32px;height:32px;background:linear-gradient(135deg,#c1440e,#e85d2f);border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px;}
.s-logo-txt{font-size:18px;font-weight:900;letter-spacing:-0.5px;color:#2d2010;}
.s-logo-txt span{color:#c1440e;}
.s-badge{background:#fff8f5;border:1.5px solid #f0d0b8;border-radius:10px;padding:4px 12px;font-size:12px;font-weight:700;color:#c1440e;}

/* section card */
.s-card{background:#fff;border:1.5px solid #f0e0c8;border-radius:18px;padding:18px;margin-bottom:14px;box-shadow:0 2px 16px #c1440e08;}
.s-card-title{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#c1440e;margin-bottom:14px;opacity:.8;}

/* status pill bar */
.status-bar{display:flex;gap:8px;margin-bottom:6px;}
.status-pill{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 6px;border-radius:14px;border:2px solid transparent;cursor:pointer;transition:all .25s;font-family:'Nunito',sans-serif;}
.status-pill:hover{transform:translateY(-2px);}
.status-pill.active{transform:translateY(-3px);box-shadow:0 6px 20px #00000015;}
.sp-green{background:#f0fdf4;border-color:#86efac;}
.sp-green.active{background:#dcfce7;border-color:#22c55e;box-shadow:0 6px 20px #22c55e20;}
.sp-yellow{background:#fffbeb;border-color:#fcd34d;}
.sp-yellow.active{background:#fef9c3;border-color:#f59e0b;box-shadow:0 6px 20px #f59e0b20;}
.sp-red{background:#fff1f2;border-color:#fca5a5;}
.sp-red.active{background:#fee2e2;border-color:#ef4444;box-shadow:0 6px 20px #ef444420;}
.sp-e{font-size:22px;}
.sp-l{font-size:11px;font-weight:800;text-align:center;}
.sp-cnt{font-size:10px;font-weight:700;opacity:.7;}

/* alone banner */
.alone-banner{background:linear-gradient(135deg,#4a7c5920,#4a7c5910);border:1.5px solid #4a7c5940;border-radius:12px;padding:10px 14px;display:flex;align-items:center;gap:10px;margin-top:10px;animation:fadeup .4s ease;}
.alone-e{font-size:22px;}
.alone-txt{font-size:13px;font-weight:700;color:#2d5a3d;line-height:1.4;}
.alone-txt strong{color:#4a7c59;}
@keyframes fadeup{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}

/* confused button */
.cbtn{width:100%;padding:18px;border-radius:18px;font-size:17px;font-weight:900;border:none;cursor:pointer;transition:all .25s;font-family:'Nunito',sans-serif;letter-spacing:-.2px;}
.cbtn.off{background:#fff8f5;color:#2d2010;border:2px solid #f0d0b8;}
.cbtn.on{background:linear-gradient(135deg,#c1440e,#e85d2f);color:#fff;box-shadow:0 0 28px #c1440e35;}
.cbtn:hover{transform:scale(1.02);}
.cbtn-sub{font-size:11px;color:#94826a;text-align:center;margin-top:6px;font-weight:600;}

/* doubt form */
.s-inp{width:100%;background:#fdf6ec;border:1.5px solid #f0d0b8;border-radius:12px;padding:12px 14px;color:#2d2010;font-family:'Nunito',sans-serif;font-size:14px;resize:none;outline:none;min-height:76px;transition:border-color .2s;}
.s-inp:focus{border-color:#c1440e;}
.s-inp::placeholder{color:#b89a7a;}
.anon-note{font-size:11px;color:#94826a;margin-top:7px;display:flex;align-items:center;gap:4px;font-weight:600;}
.s-btn{padding:11px 20px;border-radius:11px;border:none;cursor:pointer;font-family:'Nunito',sans-serif;font-size:14px;font-weight:800;transition:all .2s;}
.s-btn-terra{background:linear-gradient(135deg,#c1440e,#e85d2f);color:#fff;box-shadow:0 4px 14px #c1440e30;}
.s-btn-terra:hover{transform:translateY(-1px);box-shadow:0 6px 20px #c1440e40;}
.s-btn-terra:disabled{opacity:.4;cursor:not-allowed;transform:none;}
.s-btn-sage{background:#4a7c5915;color:#4a7c59;border:1.5px solid #4a7c5940;}
.s-btn-ghost{background:transparent;color:#94826a;border:1.5px solid #f0d0b8;}

/* level tags */
.lvl-tags{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px;}
.lvl-tag{display:flex;align-items:center;gap:5px;padding:7px 12px;border-radius:10px;border:1.5px solid transparent;cursor:pointer;font-size:13px;font-weight:700;font-family:'Nunito',sans-serif;transition:all .2s;}
.lvl-tag.on{border-width:2px;transform:scale(1.03);}
.lt-g{background:#f0fdf4;border-color:#86efac;color:#166534;}
.lt-g.on{background:#dcfce7;border-color:#22c55e;}
.lt-y{background:#fffbeb;border-color:#fcd34d;color:#92400e;}
.lt-y.on{background:#fef9c3;border-color:#f59e0b;}
.lt-r{background:#fff1f2;border-color:#fca5a5;color:#991b1b;}
.lt-r.on{background:#fee2e2;border-color:#ef4444;}

/* reassurance card */
.reassure{background:linear-gradient(135deg,#4a7c5915,#4a7c5905);border:2px solid #4a7c5950;border-radius:16px;padding:16px;margin-top:12px;text-align:center;animation:popIn .4s cubic-bezier(.34,1.56,.64,1);}
@keyframes popIn{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}
.reassure-e{font-size:32px;margin-bottom:6px;}
.reassure-title{font-size:16px;font-weight:900;color:#2d5a3d;margin-bottom:4px;}
.reassure-sub{font-size:13px;color:#4a7c59;font-weight:600;}

/* poll card */
.sp-poll{background:linear-gradient(135deg,#fff8f5,#fff);border:2px solid #c1440e40;border-radius:18px;padding:18px;margin-bottom:14px;position:relative;overflow:hidden;animation:fadeup .35s ease;}
.sp-poll::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,#c1440e,#f59e0b);}
.sp-live{display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:800;color:#c1440e;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px;}
.sp-q{font-size:16px;font-weight:800;margin-bottom:14px;line-height:1.35;color:#2d2010;}
.sp-choices{display:flex;flex-direction:column;gap:7px;}
.sp-choice{display:flex;align-items:center;gap:10px;padding:13px 15px;border-radius:13px;border:2px solid #f0d0b8;background:#fdf6ec;cursor:pointer;font-family:'Nunito',sans-serif;font-size:14px;font-weight:700;color:#2d2010;transition:all .2s;width:100%;text-align:left;}
.sp-choice:hover:not(:disabled){border-color:#c1440e;background:#fff8f5;transform:scale(1.01);}
.sp-choice.picked{border-color:#c1440e;background:#fff8f5;color:#c1440e;}
.sp-choice:disabled{cursor:default;}
.sp-ce{font-size:20px;flex-shrink:0;}
.sp-done{display:flex;align-items:center;gap:5px;font-size:12px;color:#4a7c59;margin-top:10px;font-weight:700;}

/* upvote doubts */
.pub-doubt{background:#fdf6ec;border:1.5px solid #f0d0b8;border-radius:11px;padding:11px 13px;margin-bottom:8px;animation:fadeup .3s ease;}
.pub-d-txt{font-size:13px;color:#2d2010;line-height:1.5;margin-bottom:8px;}
.pub-d-meta{display:flex;align-items:center;gap:8px;}
.me-too-btn{display:flex;align-items:center;gap:5px;background:#c1440e15;color:#c1440e;border:1.5px solid #c1440e30;border-radius:8px;padding:4px 10px;font-size:12px;font-weight:800;cursor:pointer;font-family:'Nunito',sans-serif;transition:all .2s;}
.me-too-btn:hover{background:#c1440e25;}
.me-too-btn.voted{background:#c1440e;color:#fff;}
.upvote-cnt{font-size:12px;color:#94826a;font-weight:700;}

/* reactions */
.rxn-strip{display:flex;gap:8px;flex-wrap:wrap;}
.s-rxn-btn{display:flex;align-items:center;gap:5px;padding:9px 13px;border-radius:12px;border:2px solid #f0d0b8;background:#fdf6ec;cursor:pointer;font-size:14px;font-weight:700;font-family:'Nunito',sans-serif;transition:all .2s;color:#2d2010;}
.s-rxn-btn:hover{border-color:#c1440e;background:#fff8f5;}
.s-rxn-btn.on{border-color:#c1440e;background:#fff8f5;color:#c1440e;}

/* silent reactions */
.s-ldot{width:7px;height:7px;border-radius:50%;background:#c1440e;animation:ldpulse 1.5s infinite;}

/* no poll */
.no-poll{background:#fff8f5;border:2px dashed #f0d0b8;border-radius:14px;padding:20px;text-align:center;color:#94826a;font-size:13px;font-weight:600;margin-bottom:14px;line-height:1.6;}

/* reflection */
.stars{display:flex;gap:8px;justify-content:center;margin-bottom:14px;}
.star{font-size:28px;cursor:pointer;transition:transform .15s;filter:grayscale(1);}
.star.on{filter:none;}
.star:hover{transform:scale(1.2);}

/* end card */
.end-card{background:linear-gradient(135deg,#4a7c59,#2d5a3d);border-radius:18px;padding:24px;text-align:center;color:#fff;animation:popIn .5s cubic-bezier(.34,1.56,.64,1);}
.end-e{font-size:48px;margin-bottom:12px;}
.end-title{font-size:20px;font-weight:900;margin-bottom:6px;}
.end-sub{font-size:14px;opacity:.85;line-height:1.5;}
`;

const SHARED_CSS = `
/* landing */
.land-root{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;text-align:center;padding:24px;position:relative;overflow:hidden;}
.land-root::before{content:'';position:fixed;inset:0;background:#060b14;z-index:-2;}
.land-root::after{content:'';position:fixed;inset:0;z-index:-1;
  background:radial-gradient(ellipse 70% 50% at 20% 20%,#0f3a6a22,transparent),
             radial-gradient(ellipse 60% 45% at 80% 80%,#0a2a1a18,transparent);}
.land-logo{display:flex;align-items:center;gap:14px;}
.land-logo-box{width:60px;height:60px;background:linear-gradient(135deg,#3b82f6,#6366f1);border-radius:18px;display:flex;align-items:center;justify-content:center;font-size:28px;box-shadow:0 0 40px #3b82f640;animation:logoPulse 3s ease-in-out infinite;}
@keyframes logoPulse{0%,100%{box-shadow:0 0 40px #3b82f640}50%{box-shadow:0 0 60px #3b82f660}}
.land-logo-txt{font-size:38px;font-weight:800;color:#e2e8f0;letter-spacing:-1.5px;font-family:'DM Sans',sans-serif;}
.land-logo-txt span{color:#3b82f6;}
.land-h{font-size:clamp(36px,6vw,68px);font-weight:800;letter-spacing:-2.5px;line-height:1.05;color:#e2e8f0;font-family:'DM Sans',sans-serif;}
.land-h em{font-style:normal;background:linear-gradient(135deg,#3b82f6,#8b5cf6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;}
.land-sub{color:#64748b;font-size:17px;max-width:500px;line-height:1.65;font-family:'DM Sans',sans-serif;}
.land-stats{display:flex;gap:20px;flex-wrap:wrap;justify-content:center;}
.land-stat{background:#0d1a2e;border:1px solid #1e3a5f;border-radius:12px;padding:10px 18px;font-family:'DM Sans',sans-serif;}
.land-stat-v{font-size:24px;font-weight:800;color:#3b82f6;}
.land-stat-l{font-size:11px;color:#64748b;margin-top:2px;}
.role-cards{display:flex;gap:18px;flex-wrap:wrap;justify-content:center;width:100%;max-width:680px;}
.rc{flex:1;min-width:280px;border-radius:22px;padding:32px 28px;cursor:pointer;transition:all .28s;position:relative;overflow:hidden;text-align:left;}
.rc-teacher{background:linear-gradient(135deg,#0d1a2e,#0a1628);border:1.5px solid #1e3a5f;}
.rc-student{background:linear-gradient(135deg,#fffbf5,#fef9f0);border:1.5px solid #f0d0b8;}
.rc:hover{transform:translateY(-6px);}
.rc-teacher:hover{border-color:#3b82f6;box-shadow:0 20px 48px #3b82f620;}
.rc-student:hover{border-color:#c1440e;box-shadow:0 20px 48px #c1440e20;}
.rc-icon{font-size:40px;margin-bottom:16px;}
.rc-title-t{font-size:22px;font-weight:800;margin-bottom:8px;color:#e2e8f0;font-family:'DM Sans',sans-serif;}
.rc-title-s{font-size:22px;font-weight:900;margin-bottom:8px;color:#2d2010;font-family:'Nunito',sans-serif;}
.rc-desc-t{color:#64748b;font-size:14px;line-height:1.6;font-family:'DM Sans',sans-serif;}
.rc-desc-s{color:#94826a;font-size:14px;line-height:1.6;font-family:'Nunito',sans-serif;}

/* setup screens */
.setup{min-height:100vh;background:#060b14;display:flex;align-items:center;justify-content:center;padding:24px;}
.setup-box{background:#0d1a2e;border:1.5px solid #1e3a5f;border-radius:22px;padding:32px 28px;width:100%;max-width:400px;}
.setup-title{font-size:22px;font-weight:800;margin-bottom:4px;color:#e2e8f0;font-family:'DM Sans',sans-serif;}
.setup-sub{font-size:13px;color:#64748b;margin-bottom:22px;font-family:'DM Sans',sans-serif;}
.setup-form{display:flex;flex-direction:column;gap:12px;}
.setup-inp{background:#060b14;border:1.5px solid #1e3a5f;border-radius:12px;padding:13px 16px;color:#e2e8f0;font-family:'DM Sans',sans-serif;font-size:15px;outline:none;width:100%;transition:all .2s;}
.setup-inp:focus{border-color:#3b82f6;box-shadow:0 0 0 3px #3b82f620;}
.setup-inp::placeholder{color:#475569;}
.setup-btn{padding:13px;border-radius:12px;border:none;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:15px;font-weight:700;transition:all .2s;width:100%;}
.setup-btn-primary{background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff;box-shadow:0 4px 20px #3b82f630;}
.setup-btn-primary:hover{transform:translateY(-1px);box-shadow:0 8px 28px #3b82f650;}
.setup-btn-primary:disabled{opacity:.4;cursor:not-allowed;transform:none;}
.setup-btn-ghost{background:transparent;color:#64748b;border:1.5px solid #1e3a5f;margin-top:4px;}
.setup-btn-ghost:hover{border-color:#3b82f6;color:#e2e8f0;}
.s-setup{background:#fdf6ec;}
.s-setup .setup-box{background:#fff;border-color:#f0d0b8;}
.s-setup .setup-inp{background:#fdf6ec;border-color:#f0d0b8;color:#2d2010;font-family:'Nunito',sans-serif;}
.s-setup .setup-inp:focus{border-color:#c1440e;box-shadow:0 0 0 3px #c1440e15;}
.s-setup .setup-inp::placeholder{color:#b89a7a;}
.s-setup .setup-btn-primary{background:linear-gradient(135deg,#c1440e,#e85d2f);box-shadow:0 4px 20px #c1440e30;}
.s-setup .setup-btn-ghost{border-color:#f0d0b8;color:#94826a;}
.s-setup .setup-btn-ghost:hover{border-color:#c1440e;color:#2d2010;}
.s-setup .setup-title{color:#2d2010;font-family:'Nunito',sans-serif;font-weight:900;}
.s-setup .setup-sub{color:#94826a;font-family:'Nunito',sans-serif;}
`;

// ══════════════════════════════════════════════════════════════════════════
// ROOT
// ══════════════════════════════════════════════════════════════════════════
export default function DoubtBox() {
  const [view,    setView]    = useState("land");
  const [session, setSession] = useState(null);
  const [tName,   setTName]   = useState("");
  const [cName,   setCName]   = useState("");
  const [sName,   setSName]   = useState("");
  const [code,    setCode]    = useState("");
  const [toast,   setToast]   = useState(null);
  const [tick,    setTick]    = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 1500);
    return () => clearInterval(t);
  }, []);

  const toast$ = (msg, type = "g") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2600);
  };

  const createSession = () => {
    if (!tName || !cName) return;
    const c = genCode();
    DB.sessions[c] = {
      code: c, className: cName, teacherName: tName,
      doubts: [], confused: new Set(), students: new Set(),
      polls: [], reactions: {}, status: {},
      reflections: [], createdAt: Date.now(),
    };
    setSession(DB.sessions[c]);
    setView("teacher");
  };

  const joinSession = () => {
    const s = DB.sessions[code.trim()];
    if (!s)    { toast$("Invalid code ❌", "r"); return; }
    if (!sName){ toast$("Enter your name", "r"); return; }
    s.students.add(sName);
    setSession(s);
    setView("student");
  };

  return (
    <>
      <style>{SHARED_CSS}{TEACHER_CSS}{STUDENT_CSS}</style>
      {view === "land"    && <Landing    setView={setView} />}
      {view === "t-setup" && <TSetup     tName={tName} setTName={setTName} cName={cName} setCName={setCName} onCreate={createSession} back={() => setView("land")} />}
      {view === "teacher" && session && <TeacherDash session={session} toast$={toast$} tick={tick} end={() => setView("land")} />}
      {view === "s-join"  && <SJoin      code={code} setCode={setCode} sName={sName} setSName={setSName} onJoin={joinSession} back={() => setView("land")} />}
      {view === "student" && session && <StudentView session={session} sName={sName} toast$={toast$} tick={tick} />}
      {toast && <div className={`toast t${toast.type}`}>{toast.msg}</div>}
    </>
  );
}

// ── LANDING ────────────────────────────────────────────────────────────────
function Landing({ setView }) {
  return (
    <div className="land-root">
      <div className="land-logo">
        <div className="land-logo-box">📦</div>
        <div className="land-logo-txt">Doubt<span>Box</span></div>
      </div>
      <div>
        <div className="land-h">Classrooms that<br /><em>actually listen.</em></div>
        <div className="land-sub" style={{margin:"12px auto 0"}}>The first psychologically safe doubt system for Indian universities. Anonymous. AI-powered. Real-time.</div>
      </div>
      <div className="land-stats">
        {[["80%","stay silent with doubts"],["91%","feel nervous asking"],["50%","never ask all semester"]].map(([v,l]) => (
          <div key={l} className="land-stat">
            <div className="land-stat-v">{v}</div>
            <div className="land-stat-l">{l}</div>
          </div>
        ))}
      </div>
      <div className="role-cards">
        <div className="rc rc-teacher" onClick={() => setView("t-setup")}>
          <div className="rc-icon">🧑‍🏫</div>
          <div className="rc-title-t">I'm a Teacher</div>
          <div className="rc-desc-t">Command center. Launch polls, monitor live confusion, AI-group doubts, generate session reports.</div>
        </div>
        <div className="rc rc-student" onClick={() => setView("s-join")}>
          <div className="rc-icon">🎒</div>
          <div className="rc-title-s">I'm a Student</div>
          <div className="rc-desc-s">Safe space. Submit doubts anonymously, respond to polls, signal confusion — no judgment.</div>
        </div>
      </div>
    </div>
  );
}

// ── TEACHER SETUP ──────────────────────────────────────────────────────────
function TSetup({ tName, setTName, cName, setCName, onCreate, back }) {
  return (
    <div className="setup">
      <div className="setup-box">
        <div className="setup-title">🧑‍🏫 Create Session</div>
        <div className="setup-sub">Start a live class — students join with your 4-digit code</div>
        <div className="setup-form">
          <input className="setup-inp" placeholder="Your name" value={tName} onChange={e => setTName(e.target.value)} />
          <input className="setup-inp" placeholder="Subject / Class name" value={cName} onChange={e => setCName(e.target.value)} />
          <button className="setup-btn setup-btn-primary" onClick={onCreate} disabled={!tName || !cName}>🚀 Start Session</button>
          <button className="setup-btn setup-btn-ghost" onClick={back}>← Back</button>
        </div>
      </div>
    </div>
  );
}

// ── STUDENT JOIN ───────────────────────────────────────────────────────────
function SJoin({ code, setCode, sName, setSName, onJoin, back }) {
  return (
    <div className="setup s-setup">
      <div className="setup-box">
        <div className="setup-title">🎒 Join Class</div>
        <div className="setup-sub">Your name is only used to prevent duplicate votes — never shown to anyone</div>
        <div className="setup-form">
          <input className="setup-inp" placeholder="Your name" value={sName} onChange={e => setSName(e.target.value)} />
          <input className="setup-inp" placeholder="4-digit code" maxLength={4} value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g,"").slice(0,4))}
            style={{fontFamily:"'JetBrains Mono',monospace",fontSize:28,letterSpacing:10,textAlign:"center"}} />
          <button className="setup-btn setup-btn-primary" onClick={onJoin} disabled={code.length!==4||!sName}>Join Class →</button>
          <button className="setup-btn setup-btn-ghost" onClick={back}>← Back</button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// TEACHER DASHBOARD
// ══════════════════════════════════════════════════════════════════════════
function TeacherDash({ session, toast$, tick, end }) {
  const [grouped,   setGrouped]   = useState([]);
  const [aiLoad,    setAiLoad]    = useState(false);
  const [preset,    setPreset]    = useState(PRESETS[0]);
  const [question,  setQuestion]  = useState("");
  const [custOpts,  setCustOpts]  = useState(["",""]);
  const [histOpen,  setHistOpen]  = useState(null);
  const [showReport,setShowReport]= useState(false);
  const [report,    setReport]    = useState(null);
  const [genReport, setGenReport] = useState(false);
  const prevDC = useRef(0);

  const s = DB.sessions[session.code];
  if (!s) return null;

  const confPct   = s.students.size > 0 ? Math.round((s.confused.size / s.students.size) * 100) : 0;
  const lostPct   = s.students.size > 0 ? Math.round((Object.values(s.status).filter(x=>x==="lost").length / s.students.size) * 100) : 0;
  const partPct   = s.students.size > 0 ? Math.round((Object.values(s.status).filter(x=>x==="partial").length / s.students.size) * 100) : 0;
  const clearPct  = s.students.size > 0 ? Math.round((Object.values(s.status).filter(x=>x==="clear").length / s.students.size) * 100) : 0;
  const confColor = confPct < 30 ? "#22c55e" : confPct < 60 ? "#f59e0b" : "#ef4444";
  const activeP   = s.polls.filter(p => p.status === "active");
  const closedP   = s.polls.filter(p => p.status === "closed");
  const classPulse = Math.max(0, 100 - confPct - lostPct * 0.5);
  const totalRxn  = Object.values(s.reactions);

  // AI grouping
  useEffect(() => {
    if (s.doubts.length === prevDC.current || s.doubts.length === 0) return;
    prevDC.current = s.doubts.length;
    (async () => {
      setAiLoad(true);
      try {
        const raw = s.doubts.map((d,i) => `${i+1}. [${d.level}] "${d.text}" (${d.upvotes} upvotes)`).join("\n");
        const r = await claude(
          [{role:"user",content:`Group these student doubts by topic. Return ONLY valid JSON array: [{"topic":"string","doubts":[{"text":"string","level":"string","upvotes":number}],"count":number,"maxLevel":"clear|partial|lost"}]\n${raw}`}],
          "You are an AI that groups academic doubts. Return only valid JSON, no markdown."
        );
        setGrouped(JSON.parse(r.replace(/```json|```/g,"").trim()));
      } catch { setGrouped(s.doubts.map(d=>({topic:"General",doubts:[d],count:1,maxLevel:d.level}))); }
      setAiLoad(false);
    })();
  }, [tick]);

  const launch = () => {
    let q = question.trim();
    let opts, clrs;
    if (preset.id === "cust") {
      const o = custOpts.filter(x=>x.trim());
      if (!q || o.length < 2) { toast$("Need question + 2 options","r"); return; }
      opts = o.map(x=>({e:"▪️",l:x})); clrs = preset.clrs.slice(0,o.length);
    } else {
      if (!q) q = preset.label + "?";
      opts = preset.opts; clrs = preset.clrs;
    }
    s.polls.push({ id:++_pid, q, opts, clrs, votes:{}, status:"active", ts:Date.now() });
    setQuestion(""); setCustOpts(["",""]);
    toast$("⚡ Poll launched!","b");
  };

  const generateReport = async () => {
    setGenReport(true);
    const summary = {
      students: s.students.size, doubts: s.doubts.length,
      confusion: confPct, polls: s.polls.length,
      topDoubt: grouped[0]?.topic || "N/A",
      reactions: totalRxn.length,
    };
    try {
      const r = await claude(
        [{role:"user",content:`Generate a post-session teaching report for a class that had:\n${JSON.stringify(summary)}\nGrouped doubts: ${grouped.map(g=>g.topic).join(", ")}\n\nReturn JSON: {"topTopics":["string"],"unresolvedCount":number,"advice":["string"],"overallScore":number,"summary":"string"}`}],
        "You are an educational AI. Generate concise teaching reports. Return only valid JSON."
      );
      setReport(JSON.parse(r.replace(/```json|```/g,"").trim()));
    } catch { setReport({topTopics:grouped.map(g=>g.topic).slice(0,3),unresolvedCount:s.doubts.filter(d=>!d.resolved).length,advice:["Review the most upvoted doubts before next class","Consider anonymous check-ins at start of each topic"],overallScore:Math.round(classPulse),summary:"Session completed. Review flagged doubts for follow-up."}); }
    setGenReport(false);
    setShowReport(true);
  };

  return (
    <div className="t-root">
      <div className="t-wrap">
        {/* Header */}
        <div className="t-hdr">
          <div className="t-brand">
            <div className="t-logo">📦</div>
            <div className="t-name">Doubt<span>Box</span></div>
            <span style={{fontSize:13,color:"#475569",marginLeft:6}}>— {s.className}</span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
            <div className="code-pill">
              <div className="ldot"/>
              <span style={{fontSize:12,color:"#475569"}}>Code</span>
              <div className="code-val">{s.code}</div>
            </div>
            <button className="t-btn t-btn-blue" onClick={generateReport} disabled={genReport}>
              {genReport ? "Generating…" : "📊 AI Report"}
            </button>
            <button className="t-btn t-btn-ghost" onClick={end}>End</button>
          </div>
        </div>

        {/* Stats */}
        <div className="t-stats">
          {[
            {v:s.students.size, l:"Students", c:"#3b82f6", bar:"#3b82f620"},
            {v:s.doubts.length, l:"Doubts", c:"#f59e0b", bar:"#f59e0b20"},
            {v:s.confused.size, l:"Confused 🙋", c:confColor, bar:confColor+"20"},
            {v:`${confPct}%`, l:"Confusion Rate", c:confColor, bar:confColor+"20"},
            {v:Math.round(classPulse), l:"Class Pulse", c:"#8b5cf6", bar:"#8b5cf620"},
            {v:activeP.length, l:"Live Polls ⚡", c:"#06b6d4", bar:"#06b6d420"},
          ].map(({v,l,c,bar}) => (
            <div key={l} className="t-stat" style={{"--bar":bar}}>
              <div className="t-stat-v" style={{color:c}}>{v}</div>
              <div className="t-stat-l">{l}</div>
            </div>
          ))}
        </div>

        {/* Confusion + Status bar */}
        <div className="cbar-panel">
          <div className="panel-hd">🌡️ Live Confusion Meter <span style={{fontWeight:500,textTransform:"none",letterSpacing:0,fontSize:11}}>replaces hand raises</span></div>
          <div className="seg-bar">
            <div className="seg" style={{flex:clearPct||1,background:"#22c55e",minWidth:clearPct>0?undefined:"0px"}}/>
            <div className="seg" style={{flex:partPct||1,background:"#f59e0b",minWidth:partPct>0?undefined:"0px"}}/>
            <div className="seg" style={{flex:lostPct||1,background:"#ef4444",minWidth:lostPct>0?undefined:"0px"}}/>
          </div>
          <div className="cbar-labels">
            <span style={{color:"#22c55e",fontWeight:700}}>🟢 Clear {clearPct}%</span>
            <span style={{color:"#f59e0b",fontWeight:700}}>🟡 Partial {partPct}%</span>
            <span style={{color:"#ef4444",fontWeight:700}}>🔴 Lost {lostPct}%</span>
          </div>
        </div>

        {/* ⚡ Poll Launcher */}
        <div className="launcher">
          <div className="launcher-title">⚡ Quick Poll Launcher</div>
          <div className="launcher-sub">One-tap comprehension checks — students see it instantly</div>
          <div style={{fontSize:10,color:"#475569",fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}>Poll type</div>
          <div className="pst-grid">
            {PRESETS.map(p => (
              <button key={p.id} className={`pst ${preset.id===p.id?"on":""}`} onClick={()=>setPreset(p)}>
                <span className="pe">{p.icon}</span>
                <span className="pl">{p.label}</span>
              </button>
            ))}
          </div>
          {preset.id !== "cust" && (
            <><div style={{fontSize:10,color:"#475569",fontWeight:700,textTransform:"uppercase",letterSpacing:.8,marginBottom:8}}>Students will see</div>
            <div className="opt-prev">
              {preset.opts.map((o,i) => (
                <div key={i} className="opt-pip" style={{borderColor:preset.clrs[i]+"70",color:preset.clrs[i]}}>
                  <span style={{fontSize:16}}>{o.e}</span>{o.l}
                </div>
              ))}
            </div></>
          )}
          {preset.id === "cust" && (
            <div style={{marginBottom:12}}>
              {custOpts.map((o,i) => (
                <div key={i} className="cust-row">
                  <input className="t-inp" placeholder={`Option ${i+1}`} value={o}
                    onChange={e=>{const n=[...custOpts];n[i]=e.target.value;setCustOpts(n);}}/>
                  {i===custOpts.length-1 && custOpts.length<5 &&
                    <button className="t-btn t-btn-ghost t-btn-sm" onClick={()=>setCustOpts([...custOpts,""])}>+</button>}
                </div>
              ))}
            </div>
          )}
          <input className="t-inp" style={{marginBottom:0}}
            placeholder={preset.id==="cust"?"Enter your question…":`Default: "${preset.label}?" — or type custom`}
            value={question} onChange={e=>setQuestion(e.target.value)}/>
          <button className="launch-btn" onClick={launch}>⚡ Launch Poll — Students See It Instantly</button>
        </div>

        {/* Active polls */}
        {activeP.length > 0 && (
          <div style={{marginBottom:4}}>
            <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:1,marginBottom:10}}>
              ⚡ {activeP.length} Live Poll{activeP.length>1?"s":""} — Real-time Results
            </div>
            {activeP.map(p => (
              <PollCard key={p.id} poll={p} tick={tick} isLive={true}
                onClose={()=>{const x=s.polls.find(x=>x.id===p.id);if(x)x.status="closed";toast$("Poll closed");}}
                onDel={()=>{const i=s.polls.findIndex(x=>x.id===p.id);if(i>=0)s.polls.splice(i,1);}}/>
            ))}
          </div>
        )}

        {/* Grid: doubts + history */}
        <div className="t-grid">
          {/* AI Doubts */}
          <div className="t-panel">
            <div className="panel-hd">
              🤖 AI-Grouped Doubts
              {aiLoad && <span className="spin"/>}
              {!aiLoad && grouped.length>0 && <span style={{fontWeight:500,textTransform:"none",fontSize:11}}>auto-grouped</span>}
            </div>
            {grouped.length===0 && !aiLoad && <div className="empty">No doubts yet. Students submit anonymously.</div>}
            <div className="d-list">
              {grouped.map((g,i) => {
                const color = g.maxLevel==="lost"?"#ef4444":g.maxLevel==="partial"?"#f59e0b":"#22c55e";
                return (
                  <div key={i} className="d-card">
                    <div className="d-chips">
                      <span className="chip chip-b">×{g.count}</span>
                      <span className="chip" style={{background:color+"20",color}}>{g.topic}</span>
                      {g.count>3 && <span className="chip chip-r">🔥 Hot</span>}
                    </div>
                    {g.doubts.map((d,j) => (
                      <div key={j}>
                        <div className="d-txt">• {d.text||d}</div>
                        <div className="d-meta">
                          <span className="chip" style={{background:"#ffffff10",color:"#64748b",fontSize:10}}>{d.level||"partial"}</span>
                          <span style={{fontSize:11,color:"#64748b"}}>👍 {d.upvotes||0}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Poll History + Reactions */}
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            <div className="t-panel">
              <div className="panel-hd">📋 Poll History <span style={{fontWeight:500,textTransform:"none",fontSize:11}}>{closedP.length} closed</span></div>
              {closedP.length===0 && <div className="empty">Closed polls appear here.</div>}
              {closedP.slice(0,3).map(p => (
                <div key={p.id}>
                  <div className="hi" onClick={()=>setHistOpen(histOpen===p.id?null:p.id)}>
                    <div className="hi-q">{p.q}</div>
                    <div className="hi-m">{Object.keys(p.votes).length} votes · {histOpen===p.id?"▲":"▼ expand"}</div>
                  </div>
                  {histOpen===p.id && <PollCard poll={p} tick={tick} isLive={false}
                    onReopen={()=>{const x=s.polls.find(x=>x.id===p.id);if(x)x.status="active";toast$("Reopened","b");}}
                    onDel={()=>{const i=s.polls.findIndex(x=>x.id===p.id);if(i>=0)s.polls.splice(i,1);}}/>}
                </div>
              ))}
            </div>
            <div className="t-panel">
              <div className="panel-hd">💬 Silent Reactions</div>
              <div className="rxn-row">
                {REACTIONS.map(r => {
                  const cnt = totalRxn.filter(x=>x===r.e).length;
                  return (
                    <div key={r.e} className="rxn-pill">
                      <span>{r.e}</span>
                      <span style={{fontSize:12,color:"#64748b"}}>{r.l}</span>
                      <span className="rxn-cnt">{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Heatmap */}
        {grouped.length > 0 && (
          <div className="t-panel" style={{marginTop:14}}>
            <div className="panel-hd">🔥 Topic Confusion Heatmap</div>
            <div className="hmap">
              {grouped.slice(0,6).map((t,i) => {
                const h = Math.min(t.count/5,1);
                return (
                  <div key={i} className="hcell" style={{background:`rgba(239,68,68,${.12+h*.5})`,color:h>.5?"#fca5a5":"#64748b"}}>
                    <div style={{fontSize:10,marginBottom:3}}>{t.topic}</div>
                    <div style={{fontSize:20,fontWeight:800}}>{t.count}</div>
                    <div style={{fontSize:9}}>doubts</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* AI Report Modal */}
      {showReport && report && (
        <div className="modal-overlay" onClick={()=>setShowReport(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <div className="modal-title">📊 AI Session Report</div>
            <div className="modal-sub">{s.className} · {s.teacherName} · {Object.keys(s.students).length||s.students.size} students</div>
            <div className="report-section">
              <div className="report-section-title">Overall Class Score</div>
              <div style={{fontSize:48,fontWeight:800,color:report.overallScore>70?"#22c55e":report.overallScore>40?"#f59e0b":"#ef4444",lineHeight:1}}>{report.overallScore}<span style={{fontSize:18,color:"#475569"}}>/100</span></div>
              <div className="report-item" style={{marginTop:8}}>{report.summary}</div>
            </div>
            <div className="report-section">
              <div className="report-section-title">🔥 Top Confused Topics</div>
              {(report.topTopics||[]).map((t,i) => <div key={i} className="report-item">• {t}</div>)}
            </div>
            <div className="report-section">
              <div className="report-section-title">💡 Teaching Advice</div>
              {(report.advice||[]).map((a,i) => <div key={i} className="report-item">→ {a}</div>)}
            </div>
            <div className="report-section">
              <div className="report-section-title">📈 Session Stats</div>
              {[["Students joined",s.students.size],["Doubts submitted",s.doubts.length],["Polls launched",s.polls.length],["Peak confusion",`${confPct}%`],["Unresolved doubts",report.unresolvedCount]].map(([l,v])=>(
                <div key={l} className="report-item" style={{display:"flex",justifyContent:"space-between"}}><span>{l}</span><span style={{color:"#e2e8f0",fontWeight:700}}>{v}</span></div>
              ))}
            </div>
            <button className="t-btn t-btn-blue" style={{width:"100%",padding:"12px"}} onClick={()=>setShowReport(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Poll Result Card ───────────────────────────────────────────────────────
function PollCard({ poll, tick, isLive, onClose, onReopen, onDel }) {
  const total  = Object.keys(poll.votes).length;
  const counts = poll.opts.map((_,i) => Object.values(poll.votes).filter(v=>v===i).length);
  const winner = counts.indexOf(Math.max(...counts));
  return (
    <div className={`prc ${isLive?"live":"done"}`}>
      {isLive ? <div className="live-badge"><div className="ldot"/>Live · updating</div>
               : <div style={{fontSize:10,color:"#475569",marginBottom:8,fontWeight:700,textTransform:"uppercase",letterSpacing:.8}}>✅ Closed</div>}
      <div className="prc-q">{poll.q}</div>
      {poll.opts.map((opt,i) => {
        const cnt = counts[i]; const pct = total>0?Math.round((cnt/total)*100):0;
        const col = poll.clrs?.[i]||"#3b82f6"; const win = !isLive&&i===winner&&total>0;
        return (
          <div key={i} className="rrow">
            <div className="re">{opt.e}</div>
            <div className="rl" style={{color:win?col:"#64748b"}}>{opt.l}{win?" 🏆":""}</div>
            <div className="rtrack"><div className="rfill" style={{width:`${pct}%`,background:`linear-gradient(90deg,${col}60,${col})`}}/></div>
            <div className="rpct" style={{color:col}}>{pct}%</div>
            <div className="rcnt">{cnt}</div>
          </div>
        );
      })}
      <div className="prc-foot">
        <div className="prc-tot">👥 {total} vote{total!==1?"s":""}</div>
        <div style={{display:"flex",gap:7}}>
          {isLive  && <button className="t-btn t-btn-red t-btn-sm" onClick={onClose}>Close</button>}
          {!isLive && <button className="t-btn t-btn-green t-btn-sm" onClick={onReopen}>Reopen</button>}
          <button className="t-btn t-btn-ghost t-btn-sm" onClick={onDel}>🗑</button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// STUDENT VIEW
// ══════════════════════════════════════════════════════════════════════════
function StudentView({ session, sName, toast$, tick }) {
  const [confused,  setConfused]  = useState(false);
  const [myStatus,  setMyStatus]  = useState(null); // clear|partial|lost
  const [doubtTxt,  setDoubtTxt]  = useState("");
  const [doubtLvl,  setDoubtLvl]  = useState("partial");
  const [sending,   setSending]   = useState(false);
  const [myVotes,   setMyVotes]   = useState({});
  const [myRxn,     setMyRxn]     = useState(null);
  const [myUpvotes, setMyUpvotes] = useState(new Set());
  const [showReassure, setShowReassure] = useState(false);
  const [aloneCount,   setAloneCount]   = useState(0);
  const [stars,        setStars]        = useState(0);
  const [reflectTxt,   setReflectTxt]   = useState("");
  const [showEnd,      setShowEnd]      = useState(false);
  const seenPolls = useRef(new Set());

  const s = DB.sessions[session.code];
  if (!s) return null;

  const activePolls = s.polls.filter(p => p.status === "active");
  const pubDoubts   = s.doubts.slice(-8);

  // Status counts
  const statusCounts = {
    clear:   Object.values(s.status).filter(x=>x==="clear").length,
    partial: Object.values(s.status).filter(x=>x==="partial").length,
    lost:    Object.values(s.status).filter(x=>x==="lost").length,
  };

  useEffect(() => {
    activePolls.forEach(p => {
      if (!seenPolls.current.has(p.id)) {
        seenPolls.current.add(p.id);
        toast$("⚡ New poll from teacher!", "b");
      }
    });
  }, [tick]);

  const setStatus = (st) => {
    setMyStatus(st);
    s.status[sName] = st;
    toast$(`Status updated!`);
  };

  const toggleConfused = () => {
    const next = !confused;
    setConfused(next);
    if (next) { s.confused.add(sName); toast$("🙋 Signal sent silently!"); }
    else       { s.confused.delete(sName); }
  };

  const sendDoubt = async () => {
    const txt = doubtTxt.trim();
    if (!txt || txt.length < 4) return;
    setSending(true);
    try {
      const ok = await claude([{role:"user",content:`Is this a genuine academic doubt? YES or NO only.\n"${txt}"`}],
        "Content filter. Academic content only.");
      if (ok.trim().toUpperCase().startsWith("NO")) {
        toast$("Only study-related doubts ❌","r"); setSending(false); return;
      }
    } catch {}
    const similar = s.doubts.filter(d => d.level === doubtLvl).length;
    s.doubts.push({ text:txt, student:sName, level:doubtLvl, upvotes:0, resolved:false, ts:Date.now() });
    setAloneCount(similar);
    setShowReassure(true);
    setDoubtTxt("");
    setTimeout(() => setShowReassure(false), 5000);
    setSending(false);
  };

  const vote = (pollId, optIdx) => {
    if (myVotes[pollId] !== undefined) return;
    const poll = s.polls.find(p => p.id === pollId);
    if (!poll) return;
    poll.votes[sName] = optIdx;
    setMyVotes(prev => ({...prev,[pollId]:optIdx}));
    toast$("✅ Vote recorded!");
  };

  const upvote = (idx) => {
    if (myUpvotes.has(idx)) return;
    s.doubts[idx].upvotes = (s.doubts[idx].upvotes||0) + 1;
    setMyUpvotes(prev => new Set([...prev, idx]));
    toast$("👍 Relatable!");
  };

  const setReaction = (e) => {
    if (myRxn) delete s.reactions[sName];
    if (e !== myRxn) { s.reactions[sName] = e; setMyRxn(e); toast$("Reaction sent!"); }
    else setMyRxn(null);
  };

  const submitReflection = () => {
    if (stars === 0) { toast$("Please rate the class","r"); return; }
    s.reflections.push({ student:sName, stars, text:reflectTxt, ts:Date.now() });
    setShowEnd(true);
  };

  if (showEnd) return (
    <div className="s-root">
      <div className="s-wrap" style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:"100vh"}}>
        <div className="end-card">
          <div className="end-e">🌟</div>
          <div className="end-title">Thank you, {sName}!</div>
          <div className="end-sub">Your voice helped make this class better — even in silence.<br/>See you next time. 💚</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="s-root">
      <div className="s-wrap">
        {/* Header */}
        <div className="s-hdr">
          <div className="s-logo">
            <div className="s-logo-box">📦</div>
            <div className="s-logo-txt">Doubt<span>Box</span></div>
          </div>
          <div className="s-badge">#{s.code} · {s.className}</div>
        </div>

        {/* Understanding Status */}
        <div className="s-card">
          <div className="s-card-title">🟢 My Understanding Right Now</div>
          <div className="status-bar">
            {[
              {id:"clear",  cls:"sp-green",  e:"😊", l:"Following",    sub:`${statusCounts.clear} others`},
              {id:"partial",cls:"sp-yellow", e:"🤔", l:"Have a Doubt",  sub:`${statusCounts.partial} others`},
              {id:"lost",   cls:"sp-red",    e:"😵", l:"Totally Lost",  sub:`${statusCounts.lost} others`},
            ].map(st => (
              <div key={st.id} className={`status-pill ${st.cls} ${myStatus===st.id?"active":""}`} onClick={()=>setStatus(st.id)}>
                <span className="sp-e">{st.e}</span>
                <span className="sp-l">{st.l}</span>
                <span className="sp-cnt">{st.sub}</span>
              </div>
            ))}
          </div>
          {myStatus && (
            <div className="alone-banner">
              <span className="alone-e">🤝</span>
              <div className="alone-txt">
                <strong>{statusCounts[myStatus]} other{statusCounts[myStatus]!==1?"s":""}</strong> feel{statusCounts[myStatus]===1?"s":""} the same right now.<br/>
                <span style={{fontWeight:600,fontSize:12}}>You are never alone in this classroom.</span>
              </div>
            </div>
          )}
        </div>

        {/* Confused Button */}
        <div className="s-card">
          <div className="s-card-title">🙋 Raise Your Hand (Silently)</div>
          <button className={`cbtn ${confused?"on":"off"}`} onClick={toggleConfused}>
            {confused ? "🙋 I'm Confused — Tap to Clear" : "🙋 I'm Confused Right Now"}
          </button>
          <div className="cbtn-sub">{confused ? "✓ Your teacher knows — no one else can see this" : "Replaces raising your hand. 100% private signal."}</div>
        </div>

        {/* Active Polls */}
        {activePolls.length === 0
          ? <div className="no-poll">⏳ No active polls right now.<br/>Your teacher will launch one when ready.</div>
          : activePolls.map(poll => {
              const voted = myVotes[poll.id];
              return (
                <div key={poll.id} className="sp-poll">
                  <div className="sp-live"><div className="s-ldot"/>Live Poll from Teacher</div>
                  <div className="sp-q">{poll.q}</div>
                  <div className="sp-choices">
                    {poll.opts.map((opt,i) => (
                      <button key={i} className={`sp-choice ${voted===i?"picked":""}`}
                        onClick={()=>vote(poll.id,i)} disabled={voted!==undefined}
                        style={voted===i?{borderColor:poll.clrs?.[i]||"#c1440e",background:`${poll.clrs?.[i]||"#c1440e"}15`,color:poll.clrs?.[i]||"#c1440e"}:{}}>
                        <span className="sp-ce">{opt.e}</span>{opt.l}
                        {voted===i && <span style={{marginLeft:"auto",fontSize:16}}>✓</span>}
                      </button>
                    ))}
                  </div>
                  {voted !== undefined && <div className="sp-done">✅ Response sent — teacher sees results instantly</div>}
                </div>
              );
            })
        }

        {/* Anonymous Doubt Submission */}
        <div className="s-card">
          <div className="s-card-title">💬 Submit a Doubt Anonymously</div>
          <div style={{marginBottom:10}}>
            <div style={{fontSize:11,color:"#94826a",fontWeight:700,marginBottom:7}}>My understanding level:</div>
            <div className="lvl-tags">
              {[{id:"clear",cls:"lt-g",e:"🟢",l:"I get it but want to confirm"},
                {id:"partial",cls:"lt-y",e:"🟡",l:"I have a specific doubt"},
                {id:"lost",cls:"lt-r",e:"🔴",l:"I'm completely lost"}].map(lv => (
                <div key={lv.id} className={`lvl-tag ${lv.cls} ${doubtLvl===lv.id?"on":""}`} onClick={()=>setDoubtLvl(lv.id)}>
                  <span>{lv.e}</span>{lv.l}
                </div>
              ))}
            </div>
          </div>
          <textarea className="s-inp" placeholder="Type your question or confusion here…"
            value={doubtTxt} onChange={e=>setDoubtTxt(e.target.value)} maxLength={300}/>
          <div className="anon-note">🔒 Completely anonymous — your name is never shown to teacher or classmates</div>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:10}}>
            <span style={{fontSize:11,color:"#94826a",fontWeight:600}}>{doubtTxt.length}/300</span>
            <button className="s-btn s-btn-terra" onClick={sendDoubt} disabled={sending||doubtTxt.trim().length<4}>
              {sending?"Checking…":"Send Doubt 🚀"}
            </button>
          </div>
          {showReassure && (
            <div className="reassure">
              <div className="reassure-e">🤝</div>
              <div className="reassure-title">Sent. You are not alone.</div>
              <div className="reassure-sub">{aloneCount} other{aloneCount!==1?"s":""} felt the same level today.<br/>Your doubt is being reviewed anonymously.</div>
            </div>
          )}
        </div>

        {/* Upvote Others' Doubts */}
        {pubDoubts.length > 0 && (
          <div className="s-card">
            <div className="s-card-title">👍 Relate to Others' Doubts?</div>
            <div style={{fontSize:11,color:"#94826a",fontWeight:600,marginBottom:12}}>Tap "Me too" — helps teacher know which doubts matter most</div>
            {pubDoubts.map((d,i) => {
              const realIdx = s.doubts.length - pubDoubts.length + i;
              return (
                <div key={i} className="pub-doubt">
                  <div className="pub-d-txt">{d.text}</div>
                  <div className="pub-d-meta">
                    <span style={{fontSize:11,background:d.level==="lost"?"#fee2e2":d.level==="partial"?"#fef9c3":"#dcfce7",color:d.level==="lost"?"#991b1b":d.level==="partial"?"#92400e":"#166534",padding:"2px 7px",borderRadius:5,fontWeight:700,fontSize:10}}>{d.level}</span>
                    <button className={`me-too-btn ${myUpvotes.has(realIdx)?"voted":""}`} onClick={()=>upvote(realIdx)} disabled={myUpvotes.has(realIdx)}>
                      👍 Me too · {d.upvotes||0}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Silent Reactions */}
        <div className="s-card">
          <div className="s-card-title">💫 React to This Moment</div>
          <div style={{fontSize:11,color:"#94826a",fontWeight:600,marginBottom:10}}>One tap — no names attached</div>
          <div className="rxn-strip">
            {REACTIONS.map(r => (
              <button key={r.e} className={`s-rxn-btn ${myRxn===r.e?"on":""}`} onClick={()=>setReaction(r.e)}>
                <span>{r.e}</span><span style={{fontSize:12}}>{r.l}</span>
              </button>
            ))}
          </div>
        </div>

        {/* End of Class Reflection */}
        <div className="s-card">
          <div className="s-card-title">🌟 End-of-Class Reflection</div>
          <div style={{fontSize:14,fontWeight:700,color:"#2d2010",marginBottom:12}}>How clearly did you understand today's lecture?</div>
          <div className="stars">
            {[1,2,3,4,5].map(n => (
              <span key={n} className={`star ${stars>=n?"on":""}`} onClick={()=>setStars(n)}>⭐</span>
            ))}
          </div>
          <textarea className="s-inp" placeholder="One thing still unclear? (optional)" style={{minHeight:60}}
            value={reflectTxt} onChange={e=>setReflectTxt(e.target.value)} maxLength={200}/>
          <div style={{display:"flex",justifyContent:"flex-end",marginTop:10}}>
            <button className="s-btn s-btn-terra" onClick={submitReflection} disabled={stars===0}>
              Submit Reflection ✨
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
