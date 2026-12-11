function infoTip(text: string): string {
  return `<span class="info-tip" tabindex="0" role="button" aria-label="More info"><span class="info-ico">i</span><span class="info-bubble">${text}</span></span>`;
}

const SECRET_EYE_ICONS =
  '<span class="secret-eye-on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg></span>' +
  '<span class="secret-eye-off"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg></span>';

// Server-rendered press-and-hold eye button (JS equivalent: secretEyeHtml).
function secretEyeBtn(extraAttrs = ''): string {
  return `<button type="button" class="secret-eye" tabindex="0" aria-label="Show secret (press and hold)" title="Press and hold to reveal"${extraAttrs ? ' ' + extraAttrs : ''}>${SECRET_EYE_ICONS}</button>`;
}

export function renderDashboard(userEmail: string): string {
  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Prefix Manager — BYOIP Manager</title>
  <link rel="icon" href="https://www.cloudflare.com/favicon.ico" type="image/x-icon">
  <script>
    var _origWarn = console.warn;
    console.warn = function() {
      if (arguments[0] && typeof arguments[0] === 'string' && arguments[0].indexOf('cdn.tailwindcss.com') >= 0) return;
      return _origWarn.apply(console, arguments);
    };
  </script>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/@dagrejs/dagre@1.1.4/dist/dagre.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/docx@9.5.3/dist/index.iife.js"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <script>
    tailwind.config = {
      theme: {
        extend: {
          fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
          colors: {
            cf: { orange: '#F6821F', dark: '#0D1117', navy: '#1B2432', gray: '#8B949E', surface: '#161B22', border: '#30363D' },
          }
        }
      }
    }
  </script>
  <style>
    :root, [data-theme="dark"] {
      --page-bg: #0D1117; --surface: #161B22; --border: #30363D; --muted: #8B949E;
      --text-primary: #E5E7EB; --text-strong: #FFFFFF; --input-bg: #0D1117;
      --header-bg: rgba(22,27,34,0.85); --scrollbar: #30363D; --accent: #F6821F;
    }
    [data-theme="light"] {
      --page-bg: #F9FAFB; --surface: #FFFFFF; --border: #E5E7EB; --muted: #6B7280;
      --text-primary: #374151; --text-strong: #111827; --input-bg: #F3F4F6;
      --header-bg: rgba(255,255,255,0.85); --scrollbar: #D1D5DB; --accent: #F6821F;
    }
    html { font-size: 17px; }
    body { background: var(--page-bg); color: var(--text-primary); transition: background 0.2s, color 0.2s; }
    * { scrollbar-width: thin; scrollbar-color: var(--scrollbar) transparent; }
    ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-thumb { background: var(--scrollbar); border-radius: 3px; }
    .panel { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; }
    .fade-in { animation: fadeIn 0.3s ease-in; }
    @keyframes fadeIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
    .spinner { border: 2px solid var(--border); border-top-color: #F6821F; border-radius: 50%; width: 18px; height: 18px; animation: spin 0.8s linear infinite; display: inline-block; }
    @keyframes spin { to { transform: rotate(360deg); } }
    [data-theme="light"] .text-white:not(.btn-force-white) { color: var(--text-strong) !important; }
    [data-theme="light"] .bg-cf-orange.text-white { color: #fff !important; }
    [data-theme="light"] .bg-red-600.text-white { color: #fff !important; }
    [data-theme="light"] .bg-cf-dark { background-color: var(--input-bg) !important; }
    [data-theme="light"] .bg-cf-surface { background-color: var(--surface) !important; }
    [data-theme="light"] .border-cf-border { border-color: var(--border) !important; }
    [data-theme="light"] .text-cf-gray { color: var(--muted) !important; }
    [data-theme="light"] select, [data-theme="light"] input { background-color: var(--input-bg); color: var(--text-primary); border-color: var(--border); }
    [data-theme="light"] header { background: var(--header-bg) !important; }
    .theme-toggle { display: flex; align-items: center; padding: 2px; border-radius: 999px; background: var(--input-bg); border: 1px solid var(--border); cursor: pointer; }
    .theme-toggle-icon { width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; border-radius: 50%; transition: all 0.2s; }
    .theme-toggle-icon.active { background: #F6821F; color: #FFF; }
    .theme-toggle-icon:not(.active) { color: var(--muted); }
    .badge-advertised { background: rgba(34,197,94,0.15); color: #22c55e; border: 1px solid rgba(34,197,94,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 600; }
    .badge-withdrawn { background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 600; }
    .badge-partial { background: rgba(249,115,22,0.15); color: #f97316; border: 1px solid rgba(249,115,22,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 600; }
    .badge-pending { background: rgba(234,179,8,0.15); color: #eab308; border: 1px solid rgba(234,179,8,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 600; }
    .badge-valid { background: rgba(34,197,94,0.15); color: #22c55e; border: 1px solid rgba(34,197,94,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; }
    .badge-invalid { background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; }
    .badge-unknown { background: rgba(107,114,128,0.15); color: #6b7280; border: 1px solid rgba(107,114,128,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; }
    .badge-active { background: rgba(59,130,246,0.15); color: #3b82f6; border: 1px solid rgba(59,130,246,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; }
    .badge-service { background: rgba(168,85,247,0.15); color: #a855f7; border: 1px solid rgba(168,85,247,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; }
    .badge-delegation { background: rgba(20,184,166,0.15); color: #14b8a6; border: 1px solid rgba(20,184,166,0.3); padding: 2px 8px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; }
    .badge-tag { background: rgba(99,102,241,0.15); color: #6366f1; border: 1px solid rgba(99,102,241,0.3); padding: 2px 6px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; cursor: pointer; }
    .badge-tag:hover { background: rgba(99,102,241,0.25); }
    .inline-msg { display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px; border-radius: 6px; font-size: 0.7rem; font-weight: 500; line-height: 1.3; }
    .inline-msg-success { background: rgba(34,197,94,0.15); color: #22c55e; border: 1px solid rgba(34,197,94,0.3); }
    .inline-msg-error { background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); }
    .inline-msg-close { cursor: pointer; font-weight: 700; opacity: 0.7; margin-left: 2px; }
    .inline-msg-close:hover { opacity: 1; }
    .info-tip { position: relative; display: inline-flex; vertical-align: middle; margin-left: 4px; outline: none; }
    .info-ico { width: 14px; height: 14px; border-radius: 50%; border: 1px solid var(--border); color: var(--muted); display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; font-style: normal; line-height: 1; cursor: help; transition: all 0.15s; }
    .info-tip:hover .info-ico, .info-tip:focus .info-ico { color: #F6821F; border-color: #F6821F; }
    .info-bubble { display: none; position: fixed; z-index: 9999; width: 240px; padding: 8px 10px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 4px 16px rgba(0,0,0,0.35); font-size: 11px; font-weight: 400; line-height: 1.45; color: var(--text-primary); text-transform: none; letter-spacing: normal; white-space: normal; user-select: none; -webkit-user-select: none; }
    .info-tip:hover .info-bubble, .info-tip:focus .info-bubble, .info-tip:focus-within .info-bubble { display: block; }
    .cidr-hover { position: relative; cursor: help; }
    .rdap-tip { display: none; position: fixed; z-index: 9999; min-width: 260px; padding: 10px 12px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 4px 16px rgba(0,0,0,0.4); font-size: 11px; font-weight: 400; line-height: 1.5; color: var(--text-primary); white-space: nowrap; pointer-events: none; user-select: none; -webkit-user-select: none; }
    .cidr-hover:hover .rdap-tip { display: block; }
    .validation-hover { position: relative; display: inline-block; cursor: help; }
    .validation-tip { display: none; position: fixed; z-index: 9999; min-width: 240px; max-width: 300px; padding: 8px 10px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 4px 16px rgba(0,0,0,0.35); font-size: 11px; font-weight: 400; line-height: 1.45; color: var(--text-primary); white-space: normal; pointer-events: auto; user-select: none; -webkit-user-select: none; }
    .validation-tip::before { content: ''; position: absolute; bottom: 100%; left: 0; right: 0; height: 6px; }
    .validation-hover:hover .validation-tip { display: block; }
    .rdap-row { display: flex; gap: 6px; }
    .rdap-label { color: var(--muted); min-width: 70px; }
    .rdap-val { color: var(--text-strong); font-weight: 500; }
    .prefix-row { cursor: pointer; transition: background 0.15s; }
    .prefix-row:hover { background: rgba(246,130,31,0.05); }
    .child-row { background: rgba(246,130,31,0.02); }
    .child-row td { padding-top: 6px; padding-bottom: 6px; }
    .chevron { transition: transform 0.2s; display: inline-block; }
    .chevron.open { transform: rotate(90deg); }
    .toggle-btn { position: relative; width: 36px; height: 20px; border-radius: 10px; border: 1px solid var(--border); background: var(--input-bg); cursor: pointer; transition: all 0.2s; }
    .toggle-btn.active { background: rgba(34,197,94,0.3); border-color: #22c55e; }
    .toggle-btn .toggle-knob { position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--muted); transition: all 0.2s; }
    .toggle-btn.active .toggle-knob { left: 18px; background: #22c55e; }
    .toggle-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 100; display: flex; align-items: center; justify-content: center; }
    .modal-content { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; width: 95vw; max-width: 1200px; max-height: 90vh; overflow: auto; box-shadow: 0 20px 60px rgba(0,0,0,0.5); }
    .lg-node { cursor: pointer; }
    .lg-node rect { rx: 6; ry: 6; }
    .lg-node:hover rect { stroke: #F6821F !important; stroke-width: 2.5 !important; }
    .lg-edge { fill: none; stroke-width: 2; stroke-dasharray: 6 4; }
    .lg-graph-wrap { position: relative; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--surface); }
    .lg-graph-svg { display: block; width: 100%; cursor: grab; }
    .lg-graph-svg.panning { cursor: grabbing; }
    .lg-zoom-controls { position: absolute; bottom: 12px; left: 12px; display: flex; flex-direction: column; gap: 4px; z-index: 10; }
    .lg-zoom-btn { width: 28px; height: 28px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); color: var(--text-primary); font-size: 16px; line-height: 1; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.15s; }
    .lg-zoom-btn:hover { border-color: #F6821F; color: #F6821F; }
    .lg-filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 8px 0; }
    .lg-filter-bar select, .lg-filter-bar input[type="text"] { padding: 4px 8px; border-radius: 6px; border: 1px solid var(--border); background: var(--input-bg); color: var(--text-primary); font-size: 12px; outline: none; }
    .lg-filter-bar select:focus, .lg-filter-bar input[type="text"]:focus { border-color: #F6821F; }
    .lg-filter-bar label { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--text-primary); cursor: pointer; user-select: none; }
    .lg-filter-bar input[type="checkbox"] { accent-color: #3b82f6; cursor: pointer; }
    .lg-path-toggle { display: inline-flex; border-radius: 6px; overflow: hidden; border: 1px solid var(--border); }
    .lg-path-toggle button { padding: 4px 12px; font-size: 12px; font-weight: 500; border: none; cursor: pointer; background: var(--input-bg); color: var(--text-primary); transition: all 0.15s; }
    .lg-path-toggle button.active { background: #F6821F; color: #fff; }
    .lg-path-toggle button:disabled { opacity: 0.4; cursor: not-allowed; }
    .lg-info-icon { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 50%; border: 1px solid var(--border); font-size: 10px; color: var(--muted); cursor: help; position: relative; }
    .lg-info-icon:hover { color: #F6821F; border-color: #F6821F; }
    .lg-info-icon .lg-info-tip { display: none; position: fixed; z-index: 9999; width: 300px; padding: 8px 10px; border-radius: 6px; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 4px 12px rgba(0,0,0,0.3); font-size: 10px; color: var(--text-primary); white-space: normal; font-weight: 400; pointer-events: none; user-select: none; -webkit-user-select: none; }
    .lg-info-icon:hover .lg-info-tip { display: block; }
    .lg-vis-section { border-top: 1px solid var(--border); padding-top: 12px; margin-top: 12px; }
    .lg-vis-header { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .lg-vis-badge { display: inline-flex; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600; }
    .lg-vis-badge-green { background: rgba(34,197,94,0.2); color: #22c55e; }
    .lg-vis-badge-yellow { background: rgba(234,179,8,0.2); color: #eab308; }
    .lg-vis-badge-red { background: rgba(239,68,68,0.2); color: #ef4444; }
    .lg-vis-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--border); font-size: 12px; }
    .lg-vis-row.lg-vis-partial { background: rgba(234,179,8,0.05); border: 1px solid rgba(234,179,8,0.3); border-radius: 6px; padding: 6px 8px; margin-bottom: 4px; }
    .lg-vis-name { min-width: 140px; color: var(--text-primary); font-weight: 500; }
    .lg-vis-bar-wrap { flex: 1; max-width: 300px; height: 10px; background: var(--input-bg); border-radius: 5px; overflow: hidden; }
    .lg-vis-bar { height: 100%; border-radius: 5px; transition: width 0.3s; }
    .lg-vis-bar-green { background: #22c55e; }
    .lg-vis-bar-yellow { background: #eab308; }
    .lg-vis-bar-gray { background: var(--muted); }
    .lg-vis-pct { min-width: 40px; text-align: right; color: var(--text-primary); }
    .lg-vis-peers { min-width: 80px; text-align: right; color: var(--muted); }
    .lg-vis-row { cursor: pointer; }
    .lg-vis-row:hover { background: rgba(99,102,241,0.04); }
    .lg-vis-chevron { display: inline-flex; transition: transform 0.2s; font-size: 10px; color: var(--muted); margin-right: 4px; }
    .lg-vis-chevron.open { transform: rotate(90deg); }
    .lg-vis-detail { padding: 8px 0 8px 24px; border-bottom: 1px solid var(--border); }
    .lg-vis-detail-label { font-size: 11px; font-weight: 500; color: var(--muted); margin-bottom: 6px; }
    .lg-vis-peer-grid { display: flex; flex-wrap: wrap; gap: 4px; }
    .lg-refresh-bar { display: flex; align-items: center; gap: 8px; font-size: 11px; color: var(--muted); }
    .lg-refresh-dot { width: 6px; height: 6px; border-radius: 50%; background: #22c55e; }
    .lg-refresh-dot.active { animation: lgPulse 1s infinite; }
    @keyframes lgPulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
    .lg-asn-chip { display: inline-flex; align-items: center; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-family: 'Inter', monospace; background: var(--input-bg); border: 1px solid var(--border); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
    .lg-asn-chip:hover { background: rgba(99,102,241,0.15); border-color: rgba(99,102,241,0.4); }
    .lg-asn-chip-invalid { background: rgba(239,68,68,0.1); border-color: rgba(239,68,68,0.3); }
    .lg-asn-chip-filtered { box-shadow: 0 0 0 2px #6366f1; border-color: #6366f1; }
    .lg-community-tag { display: inline-flex; padding: 1px 5px; border-radius: 3px; font-size: 10px; font-family: monospace; background: var(--input-bg); border: 1px solid var(--border); margin: 1px; white-space: nowrap; color: var(--text-primary); }
    .lg-filter-banner { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; border-radius: 6px; font-size: 12px; margin-top: 8px; }
    [data-theme="dark"] .lg-filter-banner { background: rgba(234,179,8,0.08); border: 1px solid rgba(234,179,8,0.25); color: #fbbf24; }
    [data-theme="light"] .lg-filter-banner { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
    .lg-json-modal-content { max-width: 640px; }
    .lg-table-row-invalid { background: rgba(239,68,68,0.05); }
    .lg-table-row-invalid:hover { background: rgba(239,68,68,0.1) !important; }
    .lg-chip-tip { position: relative; }
    .lg-chip-tip .lg-chip-tiptext { display: none; position: absolute; z-index: 60; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%); padding: 4px 8px; border-radius: 4px; background: var(--surface); border: 1px solid var(--border); box-shadow: 0 2px 8px rgba(0,0,0,0.3); font-size: 10px; white-space: nowrap; color: var(--text-primary); pointer-events: none; user-select: none; -webkit-user-select: none; }
    .lg-chip-tip:hover .lg-chip-tiptext { display: block; }
    .lh-chart-wrap { position: relative; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); padding: 8px 8px 4px; }
    .lh-chart-svg { display: block; width: 100%; height: auto; }
    .lh-grid { stroke: var(--border); stroke-width: 1; }
    .lh-axis { fill: var(--muted); font-size: 11px; }
    .lh-legend { display: flex; flex-wrap: wrap; gap: 16px; font-size: 12px; color: var(--text-primary); margin: 4px 0 8px; }
    .lh-legend-item { display: inline-flex; align-items: center; gap: 6px; }
    .lh-swatch { display: inline-block; width: 22px; height: 0; border-top: 3px solid; }
    .lh-swatch-dash { border-top-style: dashed; border-top-width: 2px; }
    .lh-readout { position: absolute; top: 10px; right: 14px; padding: 4px 8px; border-radius: 6px; font-size: 11px; background: var(--surface); border: 1px solid var(--border); color: var(--text-primary); pointer-events: none; white-space: nowrap; }
    .lh-summary { font-size: 12px; color: var(--muted); margin-top: 8px; line-height: 1.6; }
    .lh-filter-bar input[type="datetime-local"] { padding: 3px 6px; border-radius: 6px; border: 1px solid var(--border); background: var(--input-bg); color: var(--text-primary); font-size: 12px; outline: none; }
    .lh-marker-hit { stroke: transparent; stroke-width: 10; cursor: help; }
    .al-badge { display: inline-flex; padding: 2px 8px; border-radius: 6px; font-size: 0.65rem; font-weight: 600; white-space: nowrap; }
    .al-badge-green { background: rgba(34,197,94,0.15); color: #22c55e; border: 1px solid rgba(34,197,94,0.3); }
    .al-badge-red { background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); }
    .al-badge-blue { background: rgba(59,130,246,0.15); color: #3b82f6; border: 1px solid rgba(59,130,246,0.3); }
    .al-badge-yellow { background: rgba(234,179,8,0.15); color: #eab308; border: 1px solid rgba(234,179,8,0.3); }
    .al-badge-gray { background: rgba(107,114,128,0.15); color: #6b7280; border: 1px solid rgba(107,114,128,0.3); }
    .al-badge-teal { background: rgba(20,184,166,0.15); color: #14b8a6; border: 1px solid rgba(20,184,166,0.3); }
    .am-link { color: #3b82f6; cursor: pointer; background: none; border: none; padding: 0; font-size: 0.6875rem; }
    .am-link:hover { text-decoration: underline; }
    .am-link:disabled { color: var(--border); cursor: default; text-decoration: none; }
    .am-link-danger { color: #ef4444; }
    .am-chip-x { color: var(--text-secondary); cursor: pointer; background: none; border: none; padding: 0 0 0 2px; }
    .am-chip-x:hover { color: #ef4444; }
    .al-row { border-bottom: 1px solid var(--border); }
    .al-row:last-child { border-bottom: none; }
    .sel-copy-btn { position: fixed; top: 0; left: 0; z-index: 10000; display: none; align-items: center; gap: 5px; padding: 5px 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--surface); color: var(--text-primary); font-size: 12px; font-weight: 500; box-shadow: 0 4px 16px rgba(0,0,0,0.35); cursor: pointer; opacity: 0; transform: translate(-50%, calc(-100% - 8px)); transition: opacity 0.12s; }
    .sel-copy-btn.visible { display: inline-flex; opacity: 1; }
    .sel-copy-btn:hover { border-color: #F6821F; color: #F6821F; }
    .sel-copy-btn.copied { border-color: #22c55e; color: #22c55e; }
    /* ── Architecture + prefix-creation flow diagrams (About panel) ── */
    .arch-diagram { display: flex; flex-direction: column; gap: 6px; overflow-x: auto; padding: 4px 0; }
    .arch-layer { display: flex; flex-wrap: wrap; align-items: stretch; justify-content: center; gap: 8px; }
    .arch-box { border: 1px solid var(--border); border-radius: 8px; background: var(--input-bg); padding: 6px 10px; color: var(--text-primary); text-align: center; min-width: 90px; }
    .arch-box-title { font-weight: 600; color: var(--text-strong); font-size: 11px; }
    .arch-box-sub { font-size: 9px; color: var(--muted); margin-top: 2px; line-height: 1.35; }
    .arch-box-worker { border-color: rgba(246,130,31,0.5); background: rgba(246,130,31,0.06); flex: 1; min-width: 260px; }
    .arch-box-store { border-color: rgba(59,130,246,0.4); background: rgba(59,130,246,0.06); }
    .arch-box-queue { border-color: rgba(34,197,94,0.4); background: rgba(34,197,94,0.06); }
    .arch-chip { display: inline-block; border: 1px solid var(--border); border-radius: 4px; background: var(--surface); padding: 1px 6px; font-size: 9px; color: var(--text-primary); margin: 2px; white-space: nowrap; }
    .arch-conn { text-align: center; color: var(--muted); font-size: 12px; line-height: 1; }
    .arch-caption { font-size: 10px; color: var(--muted); margin-top: 6px; line-height: 1.4; }
    .arch-group-label { font-size: 9px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 3px; width: 100%; text-align: left; }
    .arch-lanes { display: grid; grid-template-columns: 1fr; gap: 6px; }
    @media (min-width: 640px) { .arch-lanes { grid-template-columns: 1fr 1fr; } }
    .arch-lane { border: 1px solid var(--border); border-radius: 8px; padding: 6px 8px; background: var(--input-bg); }
    .arch-lane-title { font-size: 10px; font-weight: 700; color: var(--text-strong); margin-bottom: 4px; }
    .arch-lane-flow { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: 9px; color: var(--muted); }
    .arch-lane-step { border: 1px solid var(--border); border-radius: 4px; background: var(--surface); padding: 1px 5px; color: var(--text-primary); white-space: nowrap; }
    .am-howto-svg { width: 100%; height: auto; display: block; }
    .am-summary { list-style: none; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; color: var(--text-primary); font-size: 11px; }
    .am-summary::-webkit-details-marker { display: none; }
    .am-summary:hover .info-ico { color: #F6821F; border-color: #F6821F; }
    .am-code { background: var(--input-bg); border: 1px solid var(--border); border-radius: 6px; padding: 8px 10px; margin: 6px 0; font-family: monospace; font-size: 11px; line-height: 1.5; color: var(--text-primary); overflow-x: auto; white-space: pre; }
    /* ── Secret reveal (press-and-hold eye on token/password/API-key fields) ── */
    .secret-wrap { position: relative; display: block; }
    .secret-wrap > input { padding-right: 34px; }
    .secret-eye { position: absolute; top: 50%; right: 6px; transform: translateY(-50%); display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: none; background: transparent; color: var(--muted); cursor: pointer; border-radius: 4px; outline: none; -webkit-user-select: none; user-select: none; touch-action: none; -webkit-tap-highlight-color: transparent; }
    .secret-eye:hover, .secret-eye:focus-visible { color: var(--accent); }
    .secret-eye svg { width: 16px; height: 16px; display: block; pointer-events: none; }
    .secret-eye .secret-eye-off { display: none; }
    .secret-eye.revealed .secret-eye-on { display: none; }
    .secret-eye.revealed .secret-eye-off { display: block; }
    /* Inline eye used next to read-only masked display values */
    .secret-display { display: inline-flex; align-items: center; gap: 6px; }
    .secret-display .secret-eye { position: static; transform: none; width: 20px; height: 20px; }
  </style>
</head>
<body class="font-sans min-h-screen">
  <!-- Header -->
  <header class="sticky top-0 z-40 backdrop-blur-md border-b border-cf-border" style="background:var(--header-bg)">
    <div class="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <svg class="w-7 h-7 flex-shrink-0" viewBox="0 0 64 64" fill="none"><path d="M44.048 43.904H19.2l-1.28-4.352L41.216 36l3.84 3.072-.512 3.84-.496.992z" fill="#F6821F"/><path d="M45.056 43.392l-.512-1.984c-.256-.768-.128-1.536.384-2.048.384-.512.96-.768 1.664-.768h.64l1.024.128c2.304.256 4.864.384 7.552.384h.512c.256 0 .384-.128.512-.256.128-.256.128-.512 0-.768-.896-2.944-3.712-5.056-6.912-5.184l-2.048-.128-.768-1.536c-2.432-5.184-7.68-8.512-13.504-8.512-6.656 0-12.416 4.48-14.08 10.88l-.512 2.048-2.048.256c-3.84.512-6.784 3.84-6.784 7.808 0 .384 0 .768.128 1.152 0 .256.256.384.512.384h34.112c.256 0 .512-.256.64-.512l.128-.384c.128-.384.128-.64.128-.896-.128-.768-.384-1.536-.768-1.984z" fill="#FBAD41"/></svg>
        <div>
          <h1 class="text-base font-semibold leading-tight" style="color:var(--text-strong)">Prefix Manager</h1>
          <p class="text-[11px] text-cf-gray leading-tight mt-0.5">Add, manage, and monitor BYOIP and BYOASN IPv4 or IPv6 prefixes onboarded to Cloudflare</p>
        </div>
      </div>
      <div class="flex items-center gap-3">
        <button onclick="toggleAbout()" class="text-xs text-cf-gray hover:text-cf-orange flex items-center gap-1" title="About">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        </button>
        <a href="/api/docs" target="_blank" rel="noopener" class="text-xs text-cf-gray hover:text-cf-orange flex items-center gap-1" title="API Docs">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
        </a>
        <button onclick="toggleSettings()" class="text-xs text-cf-gray hover:text-cf-orange flex items-center gap-1" title="Settings">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
        <span id="user-email" class="text-xs text-cf-gray hidden sm:inline">${userEmail}</span>
        <div class="theme-toggle" onclick="toggleTheme()">
          <span id="theme-sun" class="theme-toggle-icon"><svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"/></svg></span>
          <span id="theme-moon" class="theme-toggle-icon active"><svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/></svg></span>
        </div>
      </div>
    </div>
  </header>

  <!-- About Panel -->
  <div id="about-panel" class="hidden max-w-7xl mx-auto px-4 mt-3 fade-in">
    <div class="panel p-4">
      <div class="flex justify-between items-start mb-2">
        <h2 class="text-sm font-semibold" style="color:var(--text-strong)">About Prefix Manager</h2>
        <button onclick="toggleAbout()" class="text-cf-gray hover:text-cf-orange text-xs">Close</button>
      </div>
      <p class="text-xs text-cf-gray leading-relaxed">
        Prefix Manager is a unified dashboard for managing BYOIP (Bring Your Own IP) prefixes across multiple Cloudflare accounts &mdash;
        covering the full lifecycle from prefix onboarding and RIR/RPKI object management through BGP advertisement, service bindings,
        delegations, and real-time propagation monitoring.
      </p>

      <div class="mt-3">
        <h3 class="text-xs font-semibold mb-1" style="color:var(--text-strong)">Prefix &amp; BGP management</h3>
        <div class="text-xs text-cf-gray leading-relaxed grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          <div>&bull; Multi-account management with API token verification</div>
          <div>&bull; Prefix stats &amp; filtering (status, lock, CIDR, ASN)</div>
          <div>&bull; BGP sub-prefix creation &amp; advertisement toggling</div>
          <div>&bull; Bulk advertise / withdraw across prefixes</div>
          <div>&bull; Service binding management (CDN, Spectrum, Magic Transit, etc.)</div>
          <div>&bull; Prefix delegations &mdash; create, list &amp; describe sub-delegations</div>
          <div>&bull; Inline prefix description editing with #tag support</div>
          <div>&bull; Tag-based filtering &mdash; add #tags to descriptions to organize and filter prefixes</div>
        </div>
      </div>

      <div class="mt-3">
        <h3 class="text-xs font-semibold mb-1" style="color:var(--text-strong)">Validation, RIR &amp; RPKI</h3>
        <div class="text-xs text-cf-gray leading-relaxed grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          <div>&bull; Prefix re-validation (RPKI, IRR, ownership)</div>
          <div>&bull; RIR API key management with auto-detection</div>
          <div>&bull; Route &amp; autnum object automation (ensure-route, ensure-autnum)</div>
          <div>&bull; RPKI ROA detail view per origin</div>
          <div>&bull; LOA (Letter of Authorization) PDF upload</div>
        </div>
      </div>

      <div class="mt-3">
        <h3 class="text-xs font-semibold mb-1" style="color:var(--text-strong)">Address Maps</h3>
        <div class="text-xs text-cf-gray leading-relaxed grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          <div>&bull; List &amp; inspect maps (scope, domains, bound IPs) &mdash; per-account or aggregate</div>
          <div>&bull; Step-by-step create wizard (account- or zone-scoped)</div>
          <div>&bull; IP selection from your CDN / Spectrum bindings</div>
          <div>&bull; Manage existing maps &mdash; add/remove IPs &amp; domains, rename, enable/disable, delete</div>
          <div>&bull; Entitlement-aware entry point (shown when a CDN/Spectrum binding exists)</div>
          <div>&bull; Withdraw guardrail warns when a prefix's IPs are on a map</div>
        </div>
      </div>

      <div class="mt-3">
        <h3 class="text-xs font-semibold mb-1" style="color:var(--text-strong)">Monitoring &amp; lookups</h3>
        <div class="text-xs text-cf-gray leading-relaxed grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
          <div>&bull; Looking Glass &mdash; interactive BGP path graph via Cloudflare Radar</div>
          <div>&bull; Prefix Visibility &mdash; global propagation % (Radar + RIPEstat)</div>
          <div>&bull; RDAP / Whois hover lookups (org, RIR, country, allocation)</div>
          <div>&bull; Activity log of all actions</div>
        </div>
      </div>

      <div class="mt-4">
        <h3 class="text-xs font-semibold mb-2" style="color:var(--text-strong)">Architecture</h3>
        <div class="arch-diagram">
          <div class="arch-layer">
            <div class="arch-box" style="min-width:240px">
              <div class="arch-box-title">Browser Dashboard (SPA)</div>
              <div class="arch-box-sub">Server-rendered HTML &bull; Tailwind &bull; dagre graph &bull; dark/light</div>
            </div>
          </div>
          <div class="arch-conn">&darr;</div>
          <div class="arch-layer">
            <div class="arch-box" style="min-width:240px">
              <div class="arch-box-title">Cloudflare Access (JWT)</div>
              <div class="arch-box-sub">accessAuthMiddleware &bull; per-user identity</div>
            </div>
          </div>
          <div class="arch-conn">&darr;</div>
          <div class="arch-layer">
            <div class="arch-box arch-box-worker">
              <div class="arch-box-title">Cloudflare Worker &middot; Hono + chanfana</div>
              <div class="arch-box-sub">Static UI (/) &bull; OpenAPI (/api/docs, /api/openapi.json) &bull; fetch() + scheduled() cron + queue() consumer &bull; KV read-through cache &bull; Durable Object coordination</div>
              <div style="margin-top:4px">
                <span class="arch-chip">settings</span><span class="arch-chip">prefixes</span><span class="arch-chip">bgp</span><span class="arch-chip">bindings</span><span class="arch-chip">delegations</span><span class="arch-chip">address-maps</span><span class="arch-chip">services</span><span class="arch-chip">rir</span><span class="arch-chip">lookups</span><span class="arch-chip">activity</span><span class="arch-chip">notifications</span><span class="arch-chip">integrations</span><span class="arch-chip">public (Query API)</span>
              </div>
            </div>
          </div>
          <div class="arch-conn">&darr;</div>
          <div class="arch-layer">
            <div class="arch-box arch-box-store"><div class="arch-box-title">D1 (prefix-mgr-db)</div><div class="arch-box-sub">source of truth: accounts, tokens,<br>RIR creds, activity, notifications, prefix state</div></div>
            <div class="arch-box arch-box-store"><div class="arch-box-title">Workers KV (CACHE)</div><div class="arch-box-sub">read-through cache for RDAP/RPKI/IRR,<br>visibility, zones, services (fail-open)</div></div>
            <div class="arch-box arch-box-queue"><div class="arch-box-title">Queue + DLQ</div><div class="arch-box-sub">prefix-mgr-notifications</div></div>
          </div>
          <div class="arch-conn">&darr;</div>
          <div class="arch-layer">
            <div class="arch-box arch-box-worker"><div class="arch-box-title">Durable Objects</div><div class="arch-box-sub">RateLimiterDO (per-account API budget) &bull; PollerDO (alarm-driven poll) &bull; BulkToggleDO (serialized bulk)</div></div>
            <div class="arch-box arch-box-store"><div class="arch-box-title">Cron + DO Alarms</div><div class="arch-box-sub">per-account Radar poll (~60s)<br>+ hourly log purge</div></div>
          </div>
          <div class="arch-conn">&darr;</div>
          <div class="arch-layer" style="flex-direction:column">
            <div class="arch-group-label">External services</div>
            <div style="text-align:center">
              <span class="arch-chip">Cloudflare API</span><span class="arch-chip">Cloudflare Audit Logs</span><span class="arch-chip">Cloudflare Radar</span><span class="arch-chip">RIPEstat</span><span class="arch-chip">IRRexplorer</span><span class="arch-chip">RDAP</span><span class="arch-chip">ARIN Reg-RWS / Whois</span><span class="arch-chip">RIPE DB</span><span class="arch-chip">Resend (email)</span><span class="arch-chip">Email Workers (email)</span><span class="arch-chip">PagerDuty</span><span class="arch-chip">Webhooks</span>
            </div>
          </div>
        </div>
        <p class="arch-caption">Requests flow top &rarr; bottom through Access into the Worker; KV is read first for cacheable lookups, Durable Objects coordinate the per-account API budget and schedule the Radar poll via alarms, and the queue consumer delivers notifications &mdash; all asynchronously against D1 (the source of truth) and external services.</p>

        <div class="mt-3">
          <div class="arch-group-label" style="margin-bottom:4px">Key workflows</div>
          <div class="arch-lanes">
            <div class="arch-lane">
              <div class="arch-lane-title">Prefix onboarding</div>
              <div class="arch-lane-flow"><span class="arch-lane-step">Create prefix</span> &rarr; <span class="arch-lane-step">Publish validation token (RIR objects)</span> &rarr; <span class="arch-lane-step">Validate</span> &rarr; <span class="arch-lane-step">Bind service</span></div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Prefix management</div>
              <div class="arch-lane-flow"><span class="arch-lane-step">List / stats / filter</span><span class="arch-lane-step">BGP advertise / withdraw</span><span class="arch-lane-step">Bindings</span><span class="arch-lane-step">Delegations</span><span class="arch-lane-step">Descriptions &amp; #tags</span></div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Event auditing</div>
              <div class="arch-lane-flow"><span class="arch-lane-step">Tool actions + Webhooks + Radar poller &rarr; D1 activity_log</span> + <span class="arch-lane-step">Cloudflare Audit Logs</span> &rarr; <span class="arch-lane-step">Merged Activity panel</span></div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Event notifications</div>
              <div class="arch-lane-flow"><span class="arch-lane-step">Radar poller detects change</span> &rarr; <span class="arch-lane-step">Queue + DLQ</span> &rarr; <span class="arch-lane-step">Email / PagerDuty / Webhook</span></div>
            </div>
          </div>
        </div>

        <div class="mt-3">
          <div class="arch-group-label" style="margin-bottom:4px">Cloudflare Workers platform &mdash; how each component is used</div>
          <div class="arch-lanes">
            <div class="arch-lane">
              <div class="arch-lane-title">Workers runtime</div>
              <div class="arch-lane-flow">One Worker exports fetch() (Hono app + OpenAPI), scheduled() (cron), and queue() (notification consumer).</div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">D1 &mdash; source of truth</div>
              <div class="arch-lane-flow">Accounts, API tokens, RIR creds, activity/audit/notification logs, and Radar prefix-state snapshots.</div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Workers KV &mdash; cache</div>
              <div class="arch-lane-flow">Read-through, fail-open cache of slow lookups (RDAP 24h, RPKI/IRR 1h, visibility 15m, routes 5m, zones/services/entitlements). Cache only &mdash; the poller always reads live.</div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Durable Objects</div>
              <div class="arch-lane-flow"><span class="arch-lane-step">RateLimiterDO</span> per-account 5-min API budget (uses editable api_rate_limit_5min) <span class="arch-lane-step">PollerDO</span> alarm-driven per-account Radar poll <span class="arch-lane-step">BulkToggleDO</span> serializes bulk advertise/withdraw</div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Queues + DLQ</div>
              <div class="arch-lane-flow">Async notification delivery with retries; exhausted messages dead-letter and surface in the Notifications Queue panel.</div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Cron Triggers + DO Alarms</div>
              <div class="arch-lane-flow">Cron heartbeats the PollerDOs each minute and purges expired logs hourly; DO Alarms drive the actual per-account poll cadence.</div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Smart Placement &amp; Logs</div>
              <div class="arch-lane-flow">Placement = smart keeps the Worker near the APIs it calls; Workers Logs persist sampled invocation logs for the cron/queue/API paths.</div>
            </div>
            <div class="arch-lane">
              <div class="arch-lane-title">Access &amp; Secrets</div>
              <div class="arch-lane-flow">Access JWT verified per request (signature/issuer/audience/expiry); CF_ACCESS_AUD and RESEND_API_KEY stored as Wrangler secrets.</div>
            </div>
          </div>
          <p class="arch-caption">KV caching, the API-budget gate, the DO poller, and DO bulk toggle are each feature-flagged (USE_KV_CACHE, USE_RATE_LIMIT_GATE, USE_DO_POLLER, USE_DO_BULK) and revert to the legacy path when disabled.</p>
        </div>
      </div>

      <p class="text-xs text-cf-gray leading-relaxed mt-3">
        <strong>Required API Token Permissions:</strong> Account &rarr; IP Prefixes (Read/Edit) + IP Prefixes: BGP On Demand (Read/Edit) + Radar (Read) + Account Settings (Read, for audit logs) + Logs (Read/Edit, for audit-log streaming) + Billing (Read, for account subscriptions/plan).
      </p>
      <p class="text-xs leading-relaxed mt-3">
        <a href="/api/docs" target="_blank" rel="noopener" style="color:#F6821F;text-decoration:none;font-weight:500">View interactive API docs (/api/docs) &#8599;</a>
        <span class="text-cf-gray">&mdash; OpenAPI spec at <a href="/api/openapi.json" target="_blank" rel="noopener" style="color:#F6821F;text-decoration:none;font-weight:500">/api/openapi.json</a></span>
      </p>
    </div>
  </div>

  <!-- Settings Panel -->
  <div id="settings-panel" class="hidden max-w-7xl mx-auto px-4 mt-3 fade-in">
    <div class="panel p-5 space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <button onclick="toggleSettings()" class="text-cf-gray hover:text-cf-orange" title="Close settings">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
          <h2 class="text-sm font-semibold" style="color:var(--text-strong)">Accounts</h2>
        </div>
        <button onclick="showAddAccount()" class="px-3 py-1 text-xs font-semibold rounded-lg border border-cf-border text-cf-gray hover:border-cf-orange hover:text-cf-orange">+ Add Account</button>
      </div>

      <div id="aggregate-accounts-setting" class="hidden rounded-lg border border-cf-border p-3 flex items-center justify-between gap-4">
        <div>
          <div class="text-xs font-semibold" style="color:var(--text-strong)">Aggregate configured accounts</div>
          <div class="text-[10px] text-cf-gray mt-0.5">Display Prefixes, Activity, and Notifications for all configured accounts</div>
        </div>
        <label class="flex items-center gap-2 text-xs text-cf-gray cursor-pointer">
          <input id="aggregate-accounts-toggle" type="checkbox" onchange="saveAggregatePreference(this.checked)" style="accent-color:#F6821F">
          Enabled
        </label>
      </div>

      <!-- Saved accounts list -->
      <div id="accounts-list" class="space-y-2"></div>

      <!-- Add account form (hidden by default) -->
      <div id="account-form" class="hidden border border-cf-border rounded-lg p-4 space-y-3">
        <h3 class="text-xs font-semibold" style="color:var(--text-strong)">Add Account</h3>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label class="block text-xs font-medium text-cf-gray mb-1">Account Label</label>
            <input id="set-label" type="text" placeholder="e.g. Production" class="w-full px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
          </div>
          <div>
            <label class="block text-xs font-medium text-cf-gray mb-1">Account ID</label>
            <input id="set-account-id" type="text" placeholder="Cloudflare Account ID" class="w-full px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
          </div>
          <div>
            <label class="block text-xs font-medium text-cf-gray mb-1">API Token <a href="#" onclick="window.open(getTokenGeneratorUrl(),'_blank');return false" class="text-cf-orange hover:underline font-normal ml-1">Generate token &#8599;</a></label>
            <div class="secret-wrap"><input id="set-api-token" type="password" placeholder="Cloudflare API Token" class="w-full px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">${secretEyeBtn()}</div>
          </div>
          <div>
            <label class="block text-xs font-medium text-cf-gray mb-1">API rate limit (req / 5 min)${infoTip('The default Cloudflare API rate limit is <strong>1200 requests / 5 min</strong>. If you need to increase this limit, reach out to your Cloudflare account team.')}</label>
            <input id="set-rate-limit" type="number" min="1" value="1200" class="w-full px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
          </div>
          <div>
            <label class="block text-xs font-medium text-cf-gray mb-1">Activity log retention (days)${infoTip('Local activity, audit, notification, and webhook log entries older than this are automatically purged. Defaults to <strong>180 days</strong>.')}</label>
            <input id="set-retention" type="number" min="1" value="180" class="w-full px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
          </div>
        </div>
        <div class="flex gap-2 items-center">
          <button onclick="saveAccount()" class="px-4 py-1.5 bg-cf-orange text-white text-xs font-semibold rounded-lg hover:bg-orange-600 transition">Save Account</button>
          <button onclick="testNewAccountToken()" class="px-4 py-1.5 border border-cf-border text-cf-gray text-xs font-semibold rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Test Token</button>
          <button onclick="hideAccountForm()" class="px-4 py-1.5 text-xs text-cf-gray hover:text-white">Cancel</button>
          <div id="test-token-result" class="flex items-center text-xs"></div>
        </div>
        <div id="set-account-msg"></div>
      </div>
    </div>
  </div>

  <!-- Main Content -->
  <main class="max-w-7xl mx-auto px-4 py-4">
    <!-- Filter Bar -->
    <div class="panel px-2.5 py-2 mb-4 flex flex-wrap items-center gap-2">
      <div class="flex items-center gap-1.5">
        <label class="text-xs text-cf-gray font-medium">Account:</label>
        <select id="filter-account" onchange="onAccountChange()" class="px-2 py-1 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none min-w-[140px]">
          <option value="">No accounts configured</option>
        </select>
      </div>
      <div class="flex items-center gap-1.5">
        <label class="text-xs text-cf-gray font-medium">Status:</label>
        <select id="filter-status" onchange="applyFilters()" class="px-2 py-1 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
          <option value="all">All</option>
          <option value="pending">Pending Approval</option>
          <option value="advertised">Advertised</option>
          <option value="withdrawn">Withdrawn</option>
          <option value="locked">Locked</option>
          <option value="unlocked">Unlocked</option>
        </select>
      </div>
      <div class="flex items-center gap-1.5">
        <label class="text-xs text-cf-gray font-medium">Prefix:</label>
        <input id="filter-prefix" type="text" placeholder="e.g. 192.168.1" oninput="applyFilters()" class="px-2 py-1 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none w-28 font-mono">
      </div>
      <div class="flex items-center gap-1.5">
        <label class="text-xs text-cf-gray font-medium">Family:</label>
        <select id="filter-family" onchange="applyFilters()" class="px-2 py-1 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
          <option value="all">All</option>
          <option value="ipv4">IPv4</option>
          <option value="ipv6">IPv6</option>
        </select>
      </div>
      <div class="flex items-center gap-1.5">
        <label class="text-xs text-cf-gray font-medium">ASN:</label>
        <input id="filter-asn" type="text" placeholder="Filter by ASN" oninput="applyFilters()" class="px-2 py-1 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none w-24">
      </div>
      <div class="flex items-center gap-1.5">
        <label class="text-xs text-cf-gray font-medium">Tag:${infoTip('Add #tags to any prefix description to organize and filter prefixes. For example: <strong>#production</strong>, <strong>#us-east</strong>, <strong>#customer-xyz</strong>. Tags are case-insensitive and support letters, numbers, hyphens, and underscores.')}</label>
        <select id="filter-tag" onchange="applyFilters()" class="px-2 py-1 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
          <option value="all">All</option>
        </select>
      </div>
      <div class="flex items-center gap-1.5">
        <label class="text-xs text-cf-gray font-medium flex items-center gap-1 cursor-pointer select-none whitespace-nowrap" title="Hide service binding rows in the expanded prefix tree">
          <input id="filter-hide-bindings" type="checkbox" onchange="toggleHideBindings(this.checked)" class="cursor-pointer" style="accent-color:#F6821F">
          Hide SVC Bindings
        </label>
      </div>
      <div class="ml-auto flex-shrink-0">
        <button onclick="resetFilters()" class="px-2.5 py-1 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition flex items-center gap-1" title="Reset all filters to defaults">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          Reset Filters
        </button>
      </div>
    </div>

    <!-- Inline status message for prefix operations -->
    <div id="prefix-msg" class="mb-3 empty:hidden"></div>

    <!-- Stats Row -->
    <div id="stats-row" class="hidden grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-3 mb-4">
      <div class="panel p-3 text-center">
        <div id="stat-total" class="text-xl font-bold" style="color:var(--text-strong)">0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">Total Prefixes</div>
        <div id="stat-total-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div class="panel p-3 text-center">
        <div id="stat-advertised" class="text-xl font-bold text-green-400">0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">Advertised</div>
        <div id="stat-advertised-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div class="panel p-3 text-center">
        <div id="stat-cap" class="text-xl font-bold text-green-400">0 / 0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">Advertised Cap</div>
        <div id="stat-cap-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div id="stat-byoip-card" class="panel p-3 text-center hidden">
        <div id="stat-byoip" class="text-xl font-bold text-green-400">0 / 0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">BYOIP Entitlement</div>
        <div id="stat-byoip-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div class="panel p-3 text-center">
        <div id="stat-withdrawn" class="text-xl font-bold text-red-400">0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">Withdrawn</div>
        <div id="stat-withdrawn-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div class="panel p-3 text-center">
        <div id="stat-locked" class="text-xl font-bold text-yellow-400">0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">Locked</div>
        <div id="stat-locked-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div class="panel p-3 text-center">
        <div id="stat-irr" class="text-xl font-bold text-green-400">0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">IRR</div>
        <div id="stat-irr-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div class="panel p-3 text-center">
        <div id="stat-rpki" class="text-xl font-bold text-green-400">0</div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">RPKI</div>
        <div id="stat-rpki-sub" class="text-[10px] text-cf-gray font-normal mt-0.5"></div>
      </div>
      <div class="panel p-3 text-center">
        <div id="stat-family" class="text-xl font-bold"><span class="text-blue-400">0</span> / <span class="text-purple-400">0</span></div>
        <div class="text-[10px] text-cf-gray uppercase tracking-wider mt-0.5">IP Version</div>
        <div id="stat-family-sub" class="text-[10px] text-cf-gray font-normal mt-0.5">IPv4 / IPv6</div>
      </div>
    </div>

    <!-- Bulk Action Bar -->
    <div id="bulk-action-bar" class="hidden panel p-3 mb-4 flex items-center gap-3 fade-in" style="border-color:#F6821F;border-width:1px">
      <span id="bulk-count" class="text-xs font-medium" style="color:var(--text-strong)">0 prefixes selected</span>
      <button onclick="bulkToggle(true)" class="px-3 py-1.5 bg-green-600 text-white btn-force-white text-xs font-medium rounded-lg hover:bg-green-700 transition flex items-center gap-1">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
        Advertise Selected
      </button>
      <button onclick="bulkToggle(false)" class="px-3 py-1.5 bg-red-600 text-white btn-force-white text-xs font-medium rounded-lg hover:bg-red-700 transition flex items-center gap-1">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/></svg>
        Withdraw Selected
      </button>
      <button onclick="clearSelection()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Clear Selection</button>
    </div>

    <!-- Prefix Table -->
    <div class="panel overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-cf-border text-left">
              <th class="px-2 py-2.5 text-cf-gray font-medium w-8"><input type="checkbox" id="select-all-checkbox" onchange="toggleSelectAll(this)" style="cursor:pointer;accent-color:#F6821F"></th>
              <th class="px-3 py-2.5 text-cf-gray font-medium w-8"></th>
              <th class="px-2 py-2.5 text-cf-gray font-medium w-8"></th>
              <th id="prefix-account-heading" class="hidden px-3 py-2.5 text-cf-gray font-medium">Account</th>
              <th class="px-3 py-2.5 text-cf-gray font-medium">Prefix (CIDR)</th>
              <th class="px-3 py-2.5 text-cf-gray font-medium">ASN</th>
              <th class="px-3 py-2.5 text-cf-gray font-medium">Status</th>
              <th class="px-3 py-2.5 text-cf-gray font-medium">IRR</th>
              <th class="px-3 py-2.5 text-cf-gray font-medium">RPKI</th>
              <th class="px-3 py-2.5 text-cf-gray font-medium">Description / Tags</th>
              <th class="px-3 py-2.5 text-cf-gray font-medium text-right"><div class="inline-flex items-center gap-1.5"><button onclick="loadPrefixes()" title="Refresh prefixes" class="px-2.5 py-1 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition inline-flex items-center gap-1"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>Refresh</button><button id="address-maps-btn" onclick="openAddressMapsModal()" title="Create / manage Address Maps" class="hidden px-2.5 py-1 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition inline-flex items-center gap-1"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg>Address Maps</button><button onclick="openAddPrefixModal()" title="Add a new prefix" class="px-2.5 py-1 border border-cf-orange text-cf-orange text-xs font-medium rounded-lg hover:bg-cf-orange hover:text-white transition inline-flex items-center gap-1"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>Add Prefix</button></div></th>
            </tr>
          </thead>
          <tbody id="prefix-table-body">
            <tr><td colspan="10" class="px-4 py-12 text-center text-cf-gray">
              <div class="flex flex-col items-center gap-2">
                <svg class="w-8 h-8 text-cf-gray opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/></svg>
                <span>Configure an account in Settings to view BYOIP prefixes</span>
              </div>
            </td></tr>
          </tbody>
        </table>
      </div>
      <div id="pagination-controls" class="hidden border-t border-cf-border px-4 py-3 flex items-center justify-between"></div>
    </div>

    <!-- Activity Log Panel -->
    <div id="activity-log-panel" class="panel overflow-hidden mt-4">
      <div onclick="toggleActivityLog()" class="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[rgba(246,130,31,0.05)] transition">
        <div class="flex items-center gap-2">
          <span id="activity-log-chevron" class="chevron text-cf-gray text-xs">&#9654;</span>
          <svg class="w-4 h-4 text-cf-gray" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
          <h3 class="text-xs font-semibold" style="color:var(--text-strong)">Activity Log</h3>
          <span id="activity-log-count" class="text-[10px] text-cf-gray px-1.5 py-0.5 rounded-full border border-cf-border hidden">0</span>
        </div>
        <div class="flex items-center gap-2">
          <select id="activity-log-account" onclick="event.stopPropagation()" onchange="event.stopPropagation();setActivityLogAccount(this.value)" class="hidden bg-cf-bg border border-cf-border text-cf-gray text-[10px] rounded px-1.5 py-0.5 focus:outline-none focus:border-cf-orange" title="Filter by account"></select>
          <select id="activity-log-window" onclick="event.stopPropagation()" onchange="event.stopPropagation();setActivityLogDays(this.value)" class="hidden bg-cf-bg border border-cf-border text-cf-gray text-[10px] rounded px-1.5 py-0.5 focus:outline-none focus:border-cf-orange" title="Time window">
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="180">Last 180 days</option>
          </select>
          <select id="activity-log-source" onclick="event.stopPropagation()" onchange="event.stopPropagation();setActivityLogSource(this.value)" class="hidden bg-cf-bg border border-cf-border text-cf-gray text-[10px] rounded px-1.5 py-0.5 focus:outline-none focus:border-cf-orange" title="Filter by source">
            <option value="all">All sources</option>
            <option value="local">Local tool</option>
            <option value="webhook">Webhook</option>
            <option value="radar">Radar</option>
            <option value="audit">Audit log</option>
          </select>
          <select id="activity-log-action" onclick="event.stopPropagation()" onchange="event.stopPropagation();setActivityLogAction(this.value)" class="hidden bg-cf-bg border border-cf-border text-cf-gray text-[10px] rounded px-1.5 py-0.5 focus:outline-none focus:border-cf-orange" title="Filter by action">
            <option value="all">All actions</option>
          </select>
          <select id="activity-log-component" onclick="event.stopPropagation()" onchange="event.stopPropagation();setActivityLogComponent(this.value)" class="hidden bg-cf-bg border border-cf-border text-cf-gray text-[10px] rounded px-1.5 py-0.5 focus:outline-none focus:border-cf-orange" title="Filter by component">
            <option value="all">All components</option>
          </select>
          <span id="activity-log-hint" class="text-[10px] text-cf-gray">Click to expand</span>
          <button id="activity-log-refresh" onclick="event.stopPropagation();loadActivityLog()" class="hidden text-cf-gray hover:text-cf-orange p-1 rounded hover:bg-[rgba(246,130,31,0.1)] transition" title="Refresh">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          </button>
        </div>
      </div>
      <div id="activity-log-body" class="hidden" style="border-top:1px solid var(--border)">
        <div id="activity-log-content">
          <div class="px-4 py-8 text-center text-cf-gray text-xs">
            <div class="spinner" style="margin:0 auto 8px"></div>
            Loading activity log...
          </div>
        </div>
      </div>
    </div>

    <!-- Notifications Queue Panel -->
    <div id="notif-queue-panel" class="panel overflow-hidden mt-4">
      <div onclick="toggleNotifQueue()" class="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[rgba(246,130,31,0.05)] transition">
        <div class="flex items-center gap-2">
          <span id="notif-queue-chevron" class="chevron text-cf-gray text-xs">&#9654;</span>
          <svg class="w-4 h-4 text-cf-gray" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
          <h3 class="text-xs font-semibold" style="color:var(--text-strong)">Notifications Queue</h3>
          <span id="notif-queue-count-ok" class="text-[10px] text-green-400 px-1.5 py-0.5 rounded-full border border-green-400/30 hidden">0 sent</span>
          <span id="notif-queue-count-fail" class="text-[10px] text-red-400 px-1.5 py-0.5 rounded-full border border-red-400/30 hidden">0 failed</span>
        </div>
        <div class="flex items-center gap-2">
          <select id="notif-queue-account" onclick="event.stopPropagation()" onchange="event.stopPropagation();setNotifQueueAccount(this.value)" class="hidden bg-cf-bg border border-cf-border text-cf-gray text-[10px] rounded px-1.5 py-0.5 focus:outline-none focus:border-cf-orange" title="Filter by account"></select>
          <span id="notif-queue-hint" class="text-[10px] text-cf-gray">Click to expand</span>
          <button id="notif-queue-refresh" onclick="event.stopPropagation();loadNotifQueue()" class="hidden text-cf-gray hover:text-cf-orange p-1 rounded hover:bg-[rgba(246,130,31,0.1)] transition" title="Refresh">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          </button>
        </div>
      </div>
      <div id="notif-queue-body" class="hidden" style="border-top:1px solid var(--border)">
        <div id="notif-queue-msg" class="px-4 pt-2 empty:hidden"></div>
        <div id="notif-queue-content">
          <div class="px-4 py-8 text-center text-cf-gray text-xs">
            <div class="spinner" style="margin:0 auto 8px"></div>
            Loading notifications...
          </div>
        </div>
      </div>
    </div>
  </main>

  <!-- Looking Glass Modal -->
  <div id="lg-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeLgModal()">
    <div class="modal-content" style="max-width:95vw;width:1400px;max-height:95vh;display:flex;flex-direction:column;">
      <div class="flex items-center justify-between p-4 border-b border-cf-border flex-shrink-0">
        <div class="flex items-center gap-4">
          <div>
            <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Looking Glass</h3>
            <p id="lg-prefix-label" class="text-xs text-cf-gray mt-0.5 font-mono"></p>
          </div>
          <div class="lg-path-toggle">
            <button id="lg-tab-paths" class="active" onclick="lgSwitchTab('paths')">Paths</button>
            <button id="lg-tab-history" onclick="lgSwitchTab('history')">History</button>
          </div>
        </div>
        <button onclick="closeLgModal()" class="text-cf-gray hover:text-cf-orange p-1">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      <div id="lg-content" class="p-4 overflow-y-auto flex-1">
        <div class="flex items-center justify-center py-12">
          <div class="spinner"></div>
          <span class="ml-2 text-xs text-cf-gray">Loading BGP routes...</span>
        </div>
      </div>
      <div id="lg-history" class="hidden p-4 overflow-y-auto flex-1"></div>
    </div>
  </div>

  <!-- Looking Glass JSON Modal -->
  <div id="lg-json-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeLgJsonModal()" style="z-index:110">
    <div class="modal-content lg-json-modal-content">
      <div class="flex items-center justify-between p-3 border-b border-cf-border">
        <div class="flex items-center gap-2">
          <h3 class="text-xs font-semibold" style="color:var(--text-strong)">Route JSON</h3>
          <button onclick="copyLgJson()" class="text-cf-gray hover:text-cf-orange text-[10px] px-1.5 py-0.5 border border-cf-border rounded hover:border-cf-orange" id="lg-json-copy-btn">Copy</button>
        </div>
        <button onclick="closeLgJsonModal()" class="text-cf-gray hover:text-cf-orange p-1">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="p-3 overflow-auto" style="max-height:60vh">
        <pre id="lg-json-content" class="text-[11px] font-mono p-3 rounded-lg" style="background:var(--input-bg);color:var(--text-primary);white-space:pre-wrap;word-break:break-all;"></pre>
      </div>
    </div>
  </div>

  <!-- Confirm Toggle Modal -->
  <div id="confirm-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeConfirmModal()">
    <div class="modal-content" style="max-width:420px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Confirm Advertisement Change</h3>
      </div>
      <div class="p-4">
        <p id="confirm-message" class="text-xs text-cf-gray mb-4"></p>
        <div class="flex justify-end gap-2">
          <button onclick="closeConfirmModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="confirm-btn" onclick="executeToggle()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Confirm</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Generic App Confirm Modal -->
  <div id="app-confirm-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeAppConfirmModal()" style="z-index:200">
    <div class="modal-content" style="max-width:420px">
      <div class="p-4 border-b border-cf-border">
        <h3 id="app-confirm-title" class="text-sm font-semibold" style="color:var(--text-strong)">Confirm</h3>
      </div>
      <div class="p-4">
        <p id="app-confirm-message" class="text-xs text-cf-gray mb-4"></p>
        <div class="flex justify-end gap-2">
          <button onclick="closeAppConfirmModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="app-confirm-btn" onclick="runAppConfirm()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Confirm</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Floating copy-on-selection button -->
  <button id="sel-copy-btn" class="sel-copy-btn" onmousedown="event.preventDefault()" onclick="copySelectionText()" title="Copy selected text" aria-label="Copy selected text"><span id="sel-copy-label">Copy</span><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" stroke-width="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke-width="2"/></svg></button>

  <!-- Delete Service Binding Confirm Modal -->
  <div id="delete-binding-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeDeleteBindingModal()">
    <div class="modal-content" style="max-width:420px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Delete Service Binding</h3>
      </div>
      <div class="p-4">
        <p id="delete-binding-message" class="text-xs text-cf-gray mb-3"></p>
        <p class="text-[10px] text-red-500 mb-4">Changes take 4–6 hours to propagate. This action cannot be undone.</p>
        <div id="delete-binding-error" class="mb-3 empty:hidden"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeDeleteBindingModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="delete-binding-btn" onclick="executeDeleteBinding()" class="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 transition">Delete</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Delete BGP Child Prefix Confirm Modal -->
  <div id="delete-bgp-prefix-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeDeleteBgpPrefixModal()">
    <div class="modal-content" style="max-width:420px">
      <div class="p-4 border-b border-cf-border">
        <h3 id="delete-bgp-prefix-title" class="text-sm font-semibold" style="color:var(--text-strong)">Delete BGP Child Prefix</h3>
      </div>
      <div class="p-4">
        <p id="delete-bgp-prefix-message" class="text-xs text-cf-gray mb-3"></p>
        <p class="text-[10px] text-red-500 mb-4">This action cannot be undone.</p>
        <div id="delete-bgp-prefix-error" class="mb-3 empty:hidden"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeDeleteBgpPrefixModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="delete-bgp-prefix-btn" onclick="executeDeleteBgpPrefix()" class="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 transition">Delete</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Delete Parent Prefix Confirm Modal -->
  <div id="delete-prefix-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeDeletePrefixModal()">
    <div class="modal-content" style="max-width:420px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Delete Prefix</h3>
      </div>
      <div class="p-4">
        <p id="delete-prefix-message" class="text-xs text-cf-gray mb-3"></p>
        <p class="text-[10px] text-red-500 mb-4">This action cannot be undone. Only unapproved prefixes can be deleted.</p>
        <div id="delete-prefix-error" class="mb-3 empty:hidden"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeDeletePrefixModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="delete-prefix-btn" onclick="executeDeletePrefix()" class="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 transition">Delete</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Add Service Binding Modal -->
  <div id="binding-modal" class="hidden modal-overlay">
    <div class="modal-content" style="max-width:480px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Add Service Binding</h3>
        <p id="binding-modal-prefix" class="text-xs text-cf-gray mt-0.5 font-mono"></p>
      </div>
      <div class="p-4">
        <p class="text-[10px] text-cf-gray mb-3">Route traffic for a CIDR range within this prefix to a Cloudflare service. Changes take 4–6 hours to propagate.</p>
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Service</label>
          <select id="binding-service" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
            <option value="">Loading services...</option>
          </select>
          <div id="binding-mt-tip" class="hidden text-[10px] text-cf-gray mt-1.5 leading-relaxed p-2 rounded-lg border border-cf-border" style="background:var(--input-bg)"></div>
        </div>
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">CIDR</label>
          <div class="flex gap-2">
            <input id="binding-ip" type="text" placeholder="IP address" class="flex-1 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">
            <span class="text-cf-gray self-center">/</span>
            <select id="binding-mask" class="w-20 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none"></select>
          </div>
        </div>
        <div id="binding-validation" class="text-[10px] mb-3 hidden"></div>
        <div id="binding-error" class="text-[10px] text-red-400 mb-3 hidden"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeBindingModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="binding-submit-btn" onclick="submitBinding()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Create Binding</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Add Child Prefix Modal -->
  <div id="child-prefix-modal" class="hidden modal-overlay">
    <div class="modal-content" style="max-width:480px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Add Child Prefix</h3>
        <p id="child-prefix-modal-parent" class="text-xs text-cf-gray mt-0.5 font-mono"></p>
      </div>
      <div class="p-4">
        <p class="text-[10px] text-cf-gray mb-3">Create a more-specific BGP child prefix within this parent prefix. Child prefixes are created in a <strong>withdrawn</strong> state and must be advertised separately.</p>
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">CIDR</label>
          <div class="flex gap-2">
            <input id="child-prefix-ip" type="text" placeholder="IP address" class="flex-1 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">
            <span class="text-cf-gray self-center">/</span>
            <select id="child-prefix-mask" onchange="onChildPrefixMaskChange()" class="w-20 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none"></select>
          </div>
        </div>
        <label class="flex items-center gap-2 mb-3 text-xs text-cf-gray cursor-pointer">
          <input id="child-prefix-fill-max" type="checkbox" onchange="onChildPrefixFillMaxToggle()" style="accent-color:#F6821F;cursor:pointer">
          <span>Fill aggregate — create the maximum number of child prefixes in free space</span>
        </label>
        <div id="child-prefix-fill-count" class="text-[10px] text-cf-gray mb-3 hidden"></div>
        <div id="child-prefix-error" class="text-[10px] text-red-400 mb-3 hidden"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeChildPrefixModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="child-prefix-submit-btn" onclick="submitChildPrefix()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Create Child Prefix</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Delegate Prefix Modal -->
  <div id="delegation-modal" class="hidden modal-overlay">
    <div class="modal-content" style="max-width:480px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Delegate Prefix</h3>
        <p id="delegation-modal-prefix" class="text-xs text-cf-gray mt-0.5 font-mono"></p>
      </div>
      <div class="p-4">
        <p class="text-[10px] text-cf-gray mb-3">Delegate a CIDR range within this prefix to another Cloudflare account. The delegated account will be able to use the prefix for their own services.</p>
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">CIDR</label>
          <div class="flex gap-2">
            <input id="delegation-ip" type="text" placeholder="IP address" class="flex-1 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">
            <span class="text-cf-gray self-center">/</span>
            <select id="delegation-mask" class="w-20 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none"></select>
          </div>
        </div>
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Delegated Account ID</label>
          <input id="delegation-account-id" type="text" placeholder="Target Cloudflare Account ID" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">
        </div>
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Description <span class="text-[10px]">(optional)</span></label>
          <input id="delegation-description" type="text" placeholder="e.g. Customer XYZ, Partner network" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>
        <div id="delegation-error" class="text-[10px] text-red-400 mb-3 hidden"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeDelegationModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="delegation-submit-btn" onclick="submitDelegation()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Create Delegation</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Delete Delegation Confirm Modal -->
  <div id="delete-delegation-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeDeleteDelegationModal()">
    <div class="modal-content" style="max-width:420px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Delete Delegation</h3>
      </div>
      <div class="p-4">
        <p id="delete-delegation-message" class="text-xs text-cf-gray mb-3"></p>
        <p class="text-[10px] text-red-500 mb-4">The delegated account will lose access to this prefix range. This action cannot be undone.</p>
        <div id="delete-delegation-error" class="mb-3 empty:hidden"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeDeleteDelegationModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="delete-delegation-btn" onclick="executeDeleteDelegation()" class="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 transition">Delete</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Bulk Toggle Confirmation Modal -->
  <div id="bulk-confirm-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeBulkConfirmModal()">
    <div class="modal-content" style="max-width:520px">
      <div class="p-4 border-b border-cf-border">
        <h3 id="bulk-confirm-title" class="text-sm font-semibold" style="color:var(--text-strong)">Confirm Bulk Advertisement Change</h3>
      </div>
      <div class="p-4">
        <p id="bulk-confirm-message" class="text-xs text-cf-gray mb-3"></p>
        <div id="bulk-confirm-list" class="max-h-48 overflow-y-auto mb-3 border border-cf-border rounded-lg p-2 text-xs font-mono"></div>
        <div id="bulk-confirm-warning" class="text-[10px] text-red-500 mb-3 hidden"></div>
        <div id="bulk-confirm-am-warning"></div>
        <div id="bulk-confirm-results" class="hidden mb-3 text-xs"></div>
        <div class="flex justify-end gap-2">
          <button onclick="closeBulkConfirmModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
          <button id="bulk-confirm-btn" onclick="executeBulkToggle()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Confirm</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Add Prefix Modal -->
  <div id="add-prefix-modal" class="hidden modal-overlay">
    <div class="modal-content" style="max-width:560px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Add Prefix</h3>
        <p class="text-xs text-cf-gray mt-0.5">Onboard a new BYOIP prefix to your Cloudflare account</p>
      </div>
      <div class="p-4" style="max-height:75vh;overflow-y:auto">
        <div id="add-prefix-account-wrap" class="hidden mb-3">
          <label class="block text-xs text-cf-gray mb-1">Prefix target account</label>
          <select id="add-prefix-account" onchange="onAddPrefixAccountChange(this.value)" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none"></select>
        </div>
        <!-- Prefixes & ASNs -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Prefixes &amp; ASNs${infoTip('Enter one or more IPv4/IPv6 prefixes in CIDR notation with their originating ASN. Use 13335 for Cloudflare ASN. Minimum size: /24 for IPv4, /48 for IPv6. Using a custom ASN (BYOASN) is a gated feature — contact your Cloudflare account team to enable it.')}</label>
          <div class="flex items-center gap-2 mb-1.5 text-[10px] text-cf-gray">
            <span class="flex-1" style="padding-left:2px">CIDR</span>
            <span class="w-28" style="padding-left:2px">ASN</span>
            <span class="w-5"></span>
          </div>
          <div id="add-prefix-rows" class="space-y-2"></div>
          <button type="button" onclick="addAddPrefixRow()" class="mt-2 px-2 py-1 text-[11px] text-cf-orange border border-cf-orange rounded hover:bg-cf-orange hover:text-white transition flex items-center gap-1">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
            Add prefix
          </button>
        </div>

        <!-- LOA -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Letter of Authorization (LOA)${infoTip('A LOA proves you are authorized to use this IP prefix. You can let Cloudflare auto-generate one, generate one from the official template, or upload your own PDF (max 10MB).')}</label>
          <div class="flex flex-col gap-2">
            <label class="flex items-center gap-2 text-xs cursor-pointer">
              <input type="radio" name="add-prefix-loa-mode" value="delegate" checked onchange="onLoaModeChange()" style="accent-color:#F6821F">
              <span style="color:var(--text-primary)">Delegate LOA auto-generation to Cloudflare</span>
            </label>
            <label class="flex items-center gap-2 text-xs cursor-pointer">
              <input type="radio" name="add-prefix-loa-mode" value="generate" onchange="onLoaModeChange()" style="accent-color:#F6821F">
              <span style="color:var(--text-primary)">Generate LOA from template</span>
            </label>
            <div id="add-prefix-loa-generate-wrap" class="hidden ml-5">
              <p class="text-[10px] text-cf-gray mb-2">Create an editable Word document (.docx) from Cloudflare's official LOA template. Add your letterhead, sign it, save as PDF, then upload.</p>
              <button type="button" onclick="openLoaGeneratorModal()" class="px-3 py-1.5 border border-cf-orange text-cf-orange text-xs font-medium rounded-lg hover:bg-cf-orange hover:text-white transition flex items-center gap-1.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                Open LOA Generator
              </button>
              <span id="add-prefix-loa-generate-status" class="text-[10px] ml-2"></span>
            </div>
            <label class="flex items-center gap-2 text-xs cursor-pointer">
              <input type="radio" name="add-prefix-loa-mode" value="upload" onchange="onLoaModeChange()" style="accent-color:#F6821F">
              <span style="color:var(--text-primary)">Upload LOA document (PDF)</span>
            </label>
            <div id="add-prefix-loa-upload-wrap" class="hidden ml-5">
              <div class="flex items-center gap-2">
                <input id="add-prefix-loa-file" type="file" accept=".pdf,application/pdf" onchange="onLoaFileSelected()" class="text-xs text-cf-gray file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border file:border-cf-border file:bg-cf-dark file:text-xs file:text-cf-gray file:cursor-pointer hover:file:border-cf-orange">
                <span id="add-prefix-loa-status" class="text-[10px]"></span>
              </div>
              <p class="text-[10px] text-cf-gray mt-1">PDF format only, max 10MB</p>
            </div>
          </div>
        </div>

        <!-- Description -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Description <span class="text-[10px]">(optional)</span></label>
          <input id="add-prefix-description" type="text" placeholder="e.g. Production network #us-east" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>

        <!-- Tags -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Tags <span class="text-[10px]">(optional)</span></label>
          <div id="add-prefix-tags" class="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark focus-within:border-cf-orange" onclick="document.getElementById('add-prefix-tags-input').focus()">
            <span id="add-prefix-tags-chips" class="contents"></span>
            <input id="add-prefix-tags-input" type="text" placeholder="Type a tag and press Enter" onkeydown="handleAddPrefixTagKeydown(this, event)" onblur="addAddPrefixTag(this.value); this.value='';" class="flex-1 min-w-[120px] bg-transparent text-sm text-white focus:outline-none">
          </div>
          <p class="text-[10px] text-cf-gray mt-1">Tags help organize and filter prefixes. They're saved as <span class="font-mono">#tags</span> inside the description (letters, numbers, hyphens, underscores). You can also type <span class="font-mono">#tags</span> directly in the description above.</p>
        </div>

        <!-- ASN validation status (BYO-ASN only): which registrar record(s) get the token -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">ASN validation ${infoTip('Which registrar record(s) must carry the Cloudflare validation token. Applies to BYO-ASN onboarding only (not AS13335).')}</label>
          <div class="flex flex-col gap-2">
            <label class="flex items-start gap-2 text-xs cursor-pointer">
              <input type="radio" name="add-prefix-asn-mode" value="validated" onchange="onAsnValidationModeChange()" class="mt-0.5" style="accent-color:#F6821F">
              <span>
                <span style="color:var(--text-primary)">This ASN is already validated with Cloudflare</span>
                <span class="block text-[10px] text-cf-gray mt-0.5">Only the route/route6 object + ROA are required. The aut-num is left untouched. Use this for additional prefixes on an ASN whose aut-num was already validated.</span>
              </span>
            </label>
            <label class="flex items-start gap-2 text-xs cursor-pointer">
              <input type="radio" name="add-prefix-asn-mode" value="new" checked onchange="onAsnValidationModeChange()" class="mt-0.5" style="accent-color:#F6821F">
              <span>
                <span style="color:var(--text-primary)">New ASN — aut-num validation also required</span>
                <span class="block text-[10px] text-cf-gray mt-0.5">The token is written to both the route/route6 object and the aut-num object. Required the first time a prefix is onboarded for this ASN.</span>
              </span>
            </label>
            <div id="add-prefix-autnum-create-wrap" class="ml-5">
              <label class="flex items-start gap-2 text-xs cursor-pointer">
                <input id="add-prefix-autnum-create" type="checkbox" class="mt-0.5" checked style="accent-color:#F6821F">
                <span>
                  <span style="color:var(--text-primary)">Create the aut-num object if it doesn't exist</span>
                  <span class="block text-[10px] text-cf-gray mt-0.5">Checks the registrar for the aut-num first; if it is missing it is created, then the validation token is added. Uncheck to leave a missing aut-num alone.</span>
                </span>
              </label>
            </div>
          </div>
        </div>

        <!-- Dev/test: skip RIR record creation -->
        <div class="mb-3 p-2 rounded-lg border border-dashed border-yellow-500/40" style="background:rgba(234,179,8,0.06)">
          <label class="flex items-start gap-2 text-xs cursor-pointer">
            <input id="add-prefix-skip-rir" type="checkbox" class="mt-0.5" style="accent-color:#F6821F">
            <span>
              <span style="color:var(--text-primary)">Dev: skip RIR record validation (test validation failure)</span>
              <span class="block text-[10px] text-cf-gray mt-0.5">Creates the prefix and triggers Cloudflare validation <strong>without</strong> dynamic token injection into your route/aut-num objects. Use this to confirm validation actually fails when the registrar records are missing. BYOASN only.</span>
            </span>
          </label>
        </div>

        <!-- Validation Results -->
        <div id="add-prefix-validation-results" class="hidden mb-3 p-3 rounded-lg border border-cf-border" style="background:var(--input-bg)">
          <div class="flex items-center gap-2 mb-2">
            <span class="text-xs font-semibold" style="color:var(--text-strong)">Validation Results</span>
            <span id="add-prefix-validation-badge"></span>
          </div>
          <div id="add-prefix-validation-details" class="text-[11px] space-y-1.5"></div>
        </div>

        <!-- Batch Results -->
        <div id="add-prefix-batch-results" class="hidden mb-3 p-3 rounded-lg border border-cf-border" style="background:var(--input-bg)">
          <div class="flex items-center gap-2 mb-2">
            <span class="text-xs font-semibold" style="color:var(--text-strong)">Results</span>
            <span id="add-prefix-batch-badge"></span>
          </div>
          <div id="add-prefix-batch-details" class="text-[11px] space-y-1"></div>
        </div>

        <!-- Client-Side Errors -->
        <div id="add-prefix-error" class="text-[10px] text-red-400 mb-3 hidden"></div>

        <!-- Buttons -->
        <div class="flex justify-between gap-2">
          <button id="add-prefix-validate-btn" onclick="validatePrefixRemote()" class="px-3 py-1.5 border border-blue-500 text-blue-400 text-xs font-medium rounded-lg hover:bg-blue-500 hover:text-white transition flex items-center gap-1">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            Validate IRR / ROA
          </button>
          <div class="flex gap-2">
            <button onclick="closeAddPrefixModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
            <button id="add-prefix-submit-btn" onclick="submitNewPrefix()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Add Prefix</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Address Maps Modal -->
  <div id="address-maps-modal" class="hidden modal-overlay" onclick="if(event.target===this)closeAddressMapsModal()">
    <div class="modal-content" style="max-width:820px">
      <div class="p-4 border-b border-cf-border flex items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Address Maps</h3>
          <p class="text-xs text-cf-gray mt-0.5">Map account BYOIP addresses to zones or your whole account</p>
        </div>
        <button onclick="closeAddressMapsModal()" class="text-cf-gray hover:text-cf-orange transition" title="Close">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="p-4" style="max-height:78vh;overflow-y:auto">
        <div id="address-maps-msg" class="hidden mb-3"></div>
        <!-- List view -->
        <div id="address-maps-list-view">
          <!-- How address maps work -->
          <div class="rounded-lg border border-cf-border p-3 mb-3">
            <div class="text-xs font-semibold mb-2" style="color:var(--text-strong)">How address maps work</div>
            <svg class="am-howto-svg" viewBox="0 0 784 210" role="img" aria-label="Diagram: your BYOIP IP addresses are bound by an address map to either your whole account or specific zones, and Cloudflare answers DNS for those with your IPs" preserveAspectRatio="xMidYMid meet">
              <title>How address maps work</title>
              <desc>Your BYOIP IPs flow into an address map, which applies either to the whole account (all zones) or to specific zones such as example.com.</desc>
              <defs>
                <marker id="am-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" style="fill:#F6821F"></path>
                </marker>
              </defs>
              <!-- Node A: BYOIP IPs -->
              <rect x="16" y="64" width="170" height="82" rx="8" style="fill:var(--input-bg);stroke:var(--border)"></rect>
              <text x="101" y="86" text-anchor="middle" style="fill:var(--text-strong);font-size:13px;font-weight:600">Your BYOIP IPs</text>
              <rect x="41" y="98" width="120" height="16" rx="4" style="fill:var(--surface);stroke:var(--border)"></rect>
              <text x="101" y="110" text-anchor="middle" style="fill:var(--text-primary);font-family:monospace;font-size:10px">203.0.113.10</text>
              <rect x="41" y="120" width="120" height="16" rx="4" style="fill:var(--surface);stroke:var(--border)"></rect>
              <text x="101" y="132" text-anchor="middle" style="fill:var(--text-primary);font-family:monospace;font-size:10px">203.0.113.11</text>
              <!-- Node B: Address Map -->
              <rect x="300" y="72" width="170" height="66" rx="8" style="fill:var(--input-bg);stroke:#F6821F"></rect>
              <path d="M320,92 c-5,0 -9,4 -9,9 c0,6 9,15 9,15 c0,0 9,-9 9,-15 c0,-5 -4,-9 -9,-9 z" style="fill:#F6821F"></path>
              <circle cx="320" cy="101" r="3" style="fill:var(--input-bg)"></circle>
              <text x="396" y="100" text-anchor="middle" style="fill:var(--text-strong);font-size:13px;font-weight:600">Address Map</text>
              <text x="396" y="118" text-anchor="middle" style="fill:var(--muted);font-size:10px">binds your IPs, when enabled</text>
              <!-- Node C1: Account scope -->
              <rect x="600" y="26" width="168" height="62" rx="8" style="fill:var(--input-bg);stroke:var(--border)"></rect>
              <text x="684" y="52" text-anchor="middle" style="fill:var(--text-strong);font-size:12px;font-weight:600">Account scope</text>
              <text x="684" y="70" text-anchor="middle" style="fill:var(--muted);font-size:10px">All zones in the account</text>
              <!-- Node C2: Zone scope -->
              <rect x="600" y="122" width="168" height="62" rx="8" style="fill:var(--input-bg);stroke:var(--border)"></rect>
              <text x="684" y="148" text-anchor="middle" style="fill:var(--text-strong);font-size:12px;font-weight:600">Zone scope</text>
              <text x="684" y="166" text-anchor="middle" style="fill:var(--muted);font-family:monospace;font-size:10px">example.com</text>
              <!-- Connectors -->
              <line x1="188" y1="105" x2="296" y2="105" style="stroke:#F6821F;stroke-width:2" marker-end="url(#am-arrow)"></line>
              <path d="M472,96 C530,96 540,57 596,57" style="fill:none;stroke:#F6821F;stroke-width:2" marker-end="url(#am-arrow)"></path>
              <path d="M472,114 C530,114 540,153 596,153" style="fill:none;stroke:#F6821F;stroke-width:2" marker-end="url(#am-arrow)"></path>
            </svg>
            <p class="text-[11px] text-cf-gray leading-relaxed mt-2">
              For zones using Cloudflare's authoritative DNS, proxied hostnames normally resolve to Cloudflare's shared
              <a href="https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/" target="_blank" rel="noopener" style="color:#F6821F;text-decoration:none">anycast IPs</a>.
              When you <a href="https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/#customize-cloudflare-ip-addresses" target="_blank" rel="noopener" style="color:#F6821F;text-decoration:none">customize Cloudflare's IPs</a>
              and use an address map, Cloudflare instead answers DNS for the mapped account or zones with the IP address(es) on the map.
            </p>
            <p class="text-[11px] text-cf-gray leading-relaxed mt-1.5">
              Address maps don't change <a href="https://developers.cloudflare.com/fundamentals/concepts/how-cloudflare-works/#cloudflare-as-a-reverse-proxy" target="_blank" rel="noopener" style="color:#F6821F;text-decoration:none">how Cloudflare reaches your origin</a>
              &mdash; the IP addresses in your zone's DNS records still tell Cloudflare how to connect to the origin.
            </p>
            <details class="mt-2">
              <summary class="am-summary"><span class="info-ico">i</span><span>Spectrum compatibility</span></summary>
              <div class="text-[11px] text-cf-gray leading-relaxed mt-2">
                <p>
                  You can use address maps to set up
                  <a href="https://developers.cloudflare.com/byoip/address-maps/setup/#spectrum-https-applications" target="_blank" rel="noopener" style="color:#F6821F;text-decoration:none">non-SNI support</a>
                  for Spectrum HTTPS applications. To control which IP Cloudflare uses when responding to requests for your Spectrum applications,
                  set the application's edge_ips field to static, e.g.:
                </p>
                <div class="am-code">"edge_ips": {
  "type": "static",
  "ips": ["1.2.3.4"]
}</div>
                <p>
                  For details, refer to the
                  <a href="https://developers.cloudflare.com/api/resources/spectrum#%28resource%29%20spectrum%20%3E%20%28model%29%20edge_ips%20%3E%20%28schema%29%20%3E%20%28variant%29%201" target="_blank" rel="noopener" style="color:#F6821F;text-decoration:none">Spectrum API</a>.
                </p>
              </div>
            </details>
          </div>
          <div class="flex items-center justify-between mb-3">
            <div id="address-maps-count" class="text-xs text-cf-gray"></div>
            <button onclick="startAddressMapWizard()" class="px-2.5 py-1 border border-cf-orange text-cf-orange text-xs font-medium rounded-lg hover:bg-cf-orange hover:text-white transition inline-flex items-center gap-1">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>Add Address Map
            </button>
          </div>
          <div id="address-maps-list"><div class="py-8 text-center text-cf-gray"><div class="spinner"></div><span class="ml-2">Loading address maps...</span></div></div>
        </div>
        <!-- Wizard view -->
        <div id="address-maps-wizard-view" class="hidden"></div>
      </div>
    </div>
  </div>

  <!-- LOA Generator Modal -->
  <div id="loa-generator-modal" class="hidden modal-overlay" style="z-index:110" onclick="if(event.target===this)closeLoaGeneratorModal()">
    <div class="modal-content" style="max-width:560px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">LOA Generator</h3>
        <p class="text-xs text-cf-gray mt-0.5">Generate an editable Letter of Agency (.docx) from the official Cloudflare template</p>
      </div>
      <div class="p-4" style="max-height:65vh;overflow-y:auto">
        <!-- Company Name -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Company Name <span class="text-red-400">*</span></label>
          <input id="loa-company-name" type="text" placeholder="e.g. Acme Corp" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>
        <!-- Date -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Date <span class="text-red-400">*</span></label>
          <input id="loa-date" type="date" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>
        <!-- Prefixes & ASNs -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">IP Prefixes & Originating ASNs <span class="text-red-400">*</span></label>
          <div id="loa-prefix-rows" class="space-y-2"></div>
          <button type="button" onclick="addLoaPrefixRow()" class="mt-2 px-2 py-1 text-[11px] text-cf-orange border border-cf-orange rounded hover:bg-cf-orange hover:text-white transition flex items-center gap-1">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
            Add prefix
          </button>
        </div>
        <!-- Email -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Email Address <span class="text-red-400">*</span></label>
          <input id="loa-email" type="email" placeholder="e.g. network@example.com" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>
        <!-- Telephone -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Telephone Number <span class="text-red-400">*</span></label>
          <input id="loa-telephone" type="tel" placeholder="e.g. +1-555-123-4567" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>
        <!-- Signatory Name -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Signatory Name <span class="text-red-400">*</span></label>
          <input id="loa-signatory-name" type="text" placeholder="e.g. Jane Doe" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>
        <!-- Signatory Title -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Signatory Title <span class="text-red-400">*</span></label>
          <input id="loa-signatory-title" type="text" placeholder="e.g. Network Engineer" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">
        </div>
        <!-- Company Address -->
        <div class="mb-3">
          <label class="block text-xs text-cf-gray mb-1">Company Address <span class="text-red-400">*</span></label>
          <textarea id="loa-company-address" rows="2" placeholder="e.g. 101 Townsend St, San Francisco, CA 94107" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none resize-none"></textarea>
        </div>
        <!-- Error -->
        <div id="loa-generator-error" class="text-[10px] text-red-400 mb-3 hidden"></div>
      </div>
      <!-- Buttons -->
      <div class="p-4 pt-0 flex justify-end gap-2">
        <button onclick="closeLoaGeneratorModal()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>
        <button id="loa-generate-btn" onclick="generateLoaDocx()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition flex items-center gap-1.5">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
          Generate &amp; Download
        </button>
      </div>
    </div>
  </div>

  <!-- Post-Creation Guide Modal -->
  <div id="post-creation-guide-modal" class="hidden modal-overlay" onclick="if(event.target===this)closePostCreationGuide()">
    <div class="modal-content" style="max-width:580px">
      <div class="p-4 border-b border-cf-border">
        <h3 class="text-sm font-semibold" style="color:var(--text-strong)">Prefix Created Successfully</h3>
      </div>
      <div id="post-creation-guide-body" class="p-4 text-xs" style="color:var(--text-primary)"></div>
      <div class="p-4 pt-0 flex justify-end">
        <button onclick="closePostCreationGuide()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Done</button>
      </div>
    </div>
  </div>

  <script>
    // ─── State ────────────────────────────────────────────────────
    var savedAccounts = [];
    var aggregateAccounts = false;
    var activeAccountId = '';
    var activityAccountId = '';
    var notifAccountId = '';
    var addPrefixAccountId = '';
    var notifQueueEntries = [];
    var prefixLoadErrors = [];
    var allPrefixes = [];
    var filteredPrefixes = [];
    var expandedRows = {};
    var childData = {};
    var hideBindings = false;
    var prefixStats = null;
    var byoipEntitlementByAccount = {};
    var pendingToggle = null;
    
    var rdapCache = {};
    var rpkiCache = {};
    var selectedPrefixes = new Set();
    var pendingBulkToggle = null;
    var servicesCache = {};
    var bindingModalContext = null;
    var childPrefixModalContext = null;
    var delegationModalContext = null;
    var pendingDeleteDelegation = null;
    var currentPage = 1;
    var pageSize = 25;
    var activityLogLoaded = false;
    var activityLogExpanded = false;
    var activityLogEntries = [];
    var activityLogSource = 'all';
    var activityLogAction = 'all';
    var activityLogComponent = 'all';
    var activityLogDays = 30;
    var activityLogSortDir = 'desc';
    var activityLogAuditError = '';
    var notifQueueLoaded = false;
    var notifQueueExpanded = false;
    var prefixLoadGeneration = 0;
    var activityLoadGeneration = 0;
    var notifLoadGeneration = 0;

    // ─── Tooltip Positioning (fixed, escapes overflow:hidden) ────
    function positionTooltip(triggerEl, tipEl) {
      var rect = triggerEl.getBoundingClientRect();
      tipEl.style.left = rect.left + 'px';
      tipEl.style.top = (rect.bottom + 6) + 'px';
      requestAnimationFrame(function() {
        var tipRect = tipEl.getBoundingClientRect();
        if (tipRect.bottom > window.innerHeight) {
          tipEl.style.top = (rect.top - tipRect.height - 6) + 'px';
        }
        if (tipRect.right > window.innerWidth) {
          tipEl.style.left = (window.innerWidth - tipRect.width - 8) + 'px';
        }
        if (tipRect.left < 0) {
          tipEl.style.left = '8px';
        }
      });
    }

    document.addEventListener('mouseover', function(e) {
      var infoTip = e.target.closest('.info-tip');
      if (infoTip) {
        var bubble = infoTip.querySelector('.info-bubble');
        if (bubble) positionTooltip(infoTip, bubble);
        return;
      }
      var valHover = e.target.closest('.validation-hover');
      if (valHover) {
        var tip = valHover.querySelector('.validation-tip');
        if (tip) positionTooltip(valHover, tip);
        return;
      }
      var cidrHover = e.target.closest('.cidr-hover');
      if (cidrHover) {
        var tip = cidrHover.querySelector('.rdap-tip');
        if (tip) positionTooltip(cidrHover, tip);
        return;
      }
      var lgInfoIcon = e.target.closest('.lg-info-icon');
      if (lgInfoIcon) {
        var tip = lgInfoIcon.querySelector('.lg-info-tip');
        if (tip) positionTooltip(lgInfoIcon, tip);
        return;
      }
    });

    document.addEventListener('focusin', function(e) {
      var infoTip = e.target.closest('.info-tip');
      if (infoTip) {
        var bubble = infoTip.querySelector('.info-bubble');
        if (bubble) positionTooltip(infoTip, bubble);
      }
    });

    // ─── Init ─────────────────────────────────────────────────────
    (function init() {
      var saved = localStorage.getItem('theme');
      if (saved === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        document.getElementById('theme-sun').classList.add('active');
        document.getElementById('theme-moon').classList.remove('active');
      }
      hideBindings = localStorage.getItem('hideBindings') === '1';
      var hideBindingsEl = document.getElementById('filter-hide-bindings');
      if (hideBindingsEl) hideBindingsEl.checked = hideBindings;
      loadAccounts();
    })();

    // ─── Theme ────────────────────────────────────────────────────
    function toggleTheme() {
      var html = document.documentElement;
      var isLight = html.getAttribute('data-theme') === 'light';
      html.setAttribute('data-theme', isLight ? 'dark' : 'light');
      document.getElementById('theme-sun').classList.toggle('active', !isLight);
      document.getElementById('theme-moon').classList.toggle('active', isLight);
      localStorage.setItem('theme', isLight ? 'dark' : 'light');
    }

    function toggleAbout() {
      var p = document.getElementById('about-panel');
      p.classList.toggle('hidden');
      if (!p.classList.contains('hidden')) document.getElementById('settings-panel').classList.add('hidden');
    }

    function toggleSettings() {
      var p = document.getElementById('settings-panel');
      p.classList.toggle('hidden');
      if (!p.classList.contains('hidden')) {
        document.getElementById('about-panel').classList.add('hidden');
        renderAccountsList();
      } else {
        hideAccountForm();
      }
    }

    function getTokenGeneratorUrl() {
      var perms = [
        {key:'ip_prefix',type:'edit'},
        {key:'ip_prefix_bgp_on_demand',type:'edit'},
        {key:'account_settings',type:'read'},
        {key:'logs',type:'edit'},
        {key:'radar',type:'read'},
        {key:'billing',type:'read'}
      ];
      return 'https://dash.cloudflare.com/profile/api-tokens'
        + '?permissionGroupKeys=' + encodeURIComponent(JSON.stringify(perms))
        + '&name=' + encodeURIComponent('Prefix Manager')
        + '&accountId=*&zoneId=all';
    }

    function showAddAccount() {
      var form = document.getElementById('account-form');
      if (form) form.classList.remove('hidden');
    }

    function hideAccountForm() {
      var form = document.getElementById('account-form');
      if (form) form.classList.add('hidden');
      var label = document.getElementById('set-label');
      var accId = document.getElementById('set-account-id');
      var token = document.getElementById('set-api-token');
      var rl = document.getElementById('set-rate-limit');
      var retention = document.getElementById('set-retention');
      var msg = document.getElementById('set-account-msg');
      var result = document.getElementById('test-token-result');
      if (label) label.value = '';
      if (accId) accId.value = '';
      if (token) token.value = '';
      if (rl) rl.value = '1200';
      if (retention) retention.value = '180';
      if (msg) msg.innerHTML = '';
      if (result) result.innerHTML = '';
    }

    // ─── Accounts ─────────────────────────────────────────────────
    function clearAccountDependentState() {
      prefixLoadGeneration++;
      activityLoadGeneration++;
      notifLoadGeneration++;
      activeAccountId = '';
      activityAccountId = '';
      notifAccountId = '';
      addPrefixAccountId = '';
      allPrefixes = [];
      filteredPrefixes = [];
      prefixStats = null;
      byoipEntitlementByAccount = {};
      prefixLoadErrors = [];
      expandedRows = {};
      childData = {};
      selectedPrefixes.clear();
      var selectAllCb = document.getElementById('select-all-checkbox');
      if (selectAllCb) { selectAllCb.checked = false; selectAllCb.indeterminate = false; }
      activityLogLoaded = false;
      activityLogEntries = [];
      activityLogAuditError = '';
      notifQueueLoaded = false;
      notifQueueEntries = [];
      clearInlineMsg('prefix-msg');
      clearInlineMsg('notif-queue-msg');
      updateBulkBar();
      updateStats();
      updateTagFilter();
      var tbody = document.getElementById('prefix-table-body');
      if (tbody) tbody.innerHTML = '<tr><td colspan="10" class="px-4 py-12 text-center text-cf-gray">Configure an account in Settings to load prefixes.</td></tr>';
      var heading = document.getElementById('prefix-account-heading');
      if (heading) heading.classList.add('hidden');
      var activityCount = document.getElementById('activity-log-count');
      if (activityCount) { activityCount.textContent = '0'; activityCount.classList.add('hidden'); }
      var activityContent = document.getElementById('activity-log-content');
      if (activityContent) activityContent.innerHTML = '<div class="px-4 py-8 text-center text-cf-gray text-xs">Configure an account to view activity.</div>';
      var notifContent = document.getElementById('notif-queue-content');
      if (notifContent) notifContent.innerHTML = '<div class="px-4 py-8 text-center text-cf-gray text-xs">Configure an account to view notifications.</div>';
      var notifOk = document.getElementById('notif-queue-count-ok');
      var notifFail = document.getElementById('notif-queue-count-fail');
      if (notifOk) notifOk.classList.add('hidden');
      if (notifFail) notifFail.classList.add('hidden');
    }

    async function loadAccounts() {
      try {
        var resp = await fetch('/api/settings');
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load accounts');
        savedAccounts = data.accounts || [];
        aggregateAccounts = data.aggregate_accounts === true;
        if (savedAccounts.length === 0) clearAccountDependentState();
        if (savedAccounts.length > 0) {
          var def = savedAccounts.find(function(a) { return a.is_default; }) || savedAccounts[0];
          var canUseAll = aggregateAccounts && savedAccounts.length > 1;
          var initial = canUseAll ? 'all' : def.account_id;
          var isValidSelection = function(value) {
            if (value === 'all') return canUseAll;
            return !!value && savedAccounts.some(function(a) { return a.account_id === value; });
          };
          if (!isValidSelection(activeAccountId)) activeAccountId = initial;
          if (!isValidSelection(activityAccountId)) activityAccountId = initial;
          if (!isValidSelection(notifAccountId)) notifAccountId = initial;
          if (!addPrefixAccountId || !savedAccounts.some(function(a) { return a.account_id === addPrefixAccountId; })) addPrefixAccountId = def.account_id;
        }
        renderAccountSelectors();
        renderAccountsList();
        renderAggregateSetting();
        if (savedAccounts.length > 0) loadPrefixes();
      } catch (e) {
        console.error('Failed to load accounts:', e);
        showInlineMsg('prefix-msg', 'Failed to load accounts: ' + (e && e.message ? e.message : e), 'error');
      }
    }

    function accountOptions(includeAll) {
      var html = includeAll && aggregateAccounts && savedAccounts.length > 1 ? '<option value="all">All accounts</option>' : '';
      return html + savedAccounts.map(function(a) {
        return '<option value="' + escAttr(a.account_id) + '">' + escHtml(a.account_label || a.account_id) + '</option>';
      }).join('');
    }

    function renderAccountSelectors() {
      var prefixSel = document.getElementById('filter-account');
      var activitySel = document.getElementById('activity-log-account');
      var notifSel = document.getElementById('notif-queue-account');
      var addSel = document.getElementById('add-prefix-account');
      if (savedAccounts.length === 0) {
        prefixSel.innerHTML = '<option value="">No accounts configured</option>';
        if (activitySel) activitySel.innerHTML = prefixSel.innerHTML;
        if (notifSel) notifSel.innerHTML = prefixSel.innerHTML;
        if (addSel) addSel.innerHTML = prefixSel.innerHTML;
        return;
      }
      prefixSel.innerHTML = accountOptions(true);
      if (activitySel) activitySel.innerHTML = accountOptions(true);
      if (notifSel) notifSel.innerHTML = accountOptions(true);
      if (addSel) addSel.innerHTML = accountOptions(false);
      prefixSel.value = activeAccountId || savedAccounts[0].account_id;
      if (activitySel) activitySel.value = activityAccountId || savedAccounts[0].account_id;
      if (notifSel) notifSel.value = notifAccountId || savedAccounts[0].account_id;
      if (addSel) addSel.value = addPrefixAccountId || savedAccounts[0].account_id;
    }

    function renderAggregateSetting() {
      var wrap = document.getElementById('aggregate-accounts-setting');
      var toggle = document.getElementById('aggregate-accounts-toggle');
      if (wrap) wrap.classList.toggle('hidden', savedAccounts.length < 2);
      if (toggle) toggle.checked = aggregateAccounts;
    }

    async function saveAggregatePreference(enabled) {
      var toggle = document.getElementById('aggregate-accounts-toggle');
      if (toggle) toggle.disabled = true;
      try {
        var resp = await fetch('/api/settings/preferences', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ aggregate_accounts: enabled })
        });
        var data = {};
        try { data = await resp.json(); } catch (_e) {}
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to save aggregate account preference');
        aggregateAccounts = enabled;
        if (savedAccounts.length) {
          var def = savedAccounts.find(function(a) { return a.is_default; }) || savedAccounts[0];
          activeAccountId = activityAccountId = notifAccountId = enabled && savedAccounts.length > 1 ? 'all' : def.account_id;
        }
        renderAccountSelectors();
        await loadPrefixes();
        if (activityLogExpanded) await loadActivityLog();
        if (notifQueueExpanded) await loadNotifQueue();
        showInlineMsg('prefix-msg', 'Aggregate account view ' + (enabled ? 'enabled.' : 'disabled.'), 'success');
      } catch (e) {
        renderAggregateSetting();
        showInlineMsg('prefix-msg', 'Failed to save aggregate account preference: ' + (e && e.message ? e.message : e), 'error');
      } finally {
        if (toggle) toggle.disabled = false;
      }
    }

    function accountLabel(accountId) {
      var account = savedAccounts.find(function(a) { return a.account_id === accountId; });
      return account ? (account.account_label || account.account_id) : accountId;
    }

    function prefixKey(accountId, prefixId) { return accountId + '::' + prefixId; }
    function prefixByKey(key) { return allPrefixes.find(function(p) { return prefixKey(p._account_id, p.id) === key; }); }
    function accountBadge(accountId, label) {
      var text = label || accountLabel(accountId) || 'Unknown account';
      return '<span class="al-badge al-badge-blue" title="' + escAttr(accountId || '') + '">' + escHtml(text) + '</span>';
    }

    function renderAccountsList() {
      var el = document.getElementById('accounts-list');
      if (!el) return;
      if (savedAccounts.length === 0) {
        el.innerHTML = '<p class="text-xs text-cf-gray">No accounts configured. Click "+ Add Account" to get started.</p>';
        return;
      }
      el.innerHTML = '<div class="space-y-2">' + savedAccounts.map(function(a) {
        var defBadge = a.is_default ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-orange-900 text-orange-300">Default</span>' : '';
        var aid = a.account_id;

        return '<div class="rounded-lg border border-cf-border' + (a.is_default ? ' border-orange-700' : '') + '">' +
            // Header row (clickable to expand)
            '<div class="flex items-center justify-between px-3 py-2.5 cursor-pointer bg-cf-dark rounded-t-lg" onclick="toggleAccountExpand(\\'' + escAttr(aid) + '\\')">' +
              '<div class="flex items-center gap-3">' +
                '<svg id="acct-chev-' + escAttr(aid) + '" class="w-4 h-4 text-cf-gray transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg>' +
                '<span class="text-sm font-medium" style="color:var(--text-strong)">' + escHtml(a.account_label || 'Untitled') + '</span>' +
                '<span class="text-xs text-cf-gray font-mono">' + escHtml(aid) + '</span>' +
                defBadge +
              '</div>' +
              '<div class="flex gap-2" onclick="event.stopPropagation()">' +
                (a.is_default ? '' : '<button onclick="setDefault(' + a.id + ')" class="text-xs text-cf-gray hover:text-cf-orange">Set Default</button>') +
                '<button onclick="editAccountToken(\\'' + escAttr(aid) + '\\')" class="text-xs text-cf-gray hover:text-cf-orange">Edit</button>' +
                '<button onclick="deleteAccount(' + a.id + ')" class="text-xs text-cf-gray hover:text-red-400">Delete</button>' +
              '</div>' +
            '</div>' +
            // Expandable edit section
            '<div id="acct-expand-' + escAttr(aid) + '" class="hidden border-t border-cf-border p-4">' +
              // API Token
              '<div class="pb-3">' +
                '<label class="block text-xs font-semibold mb-1" style="color:var(--text-strong)">Cloudflare API Token <a href="#" onclick="window.open(getTokenGeneratorUrl(),\\'_blank\\');return false" class="text-cf-orange hover:underline font-normal text-[11px] ml-1">Generate token &#8599;</a></label>' +
                // Display row
                '<div id="acct-token-display-' + escAttr(aid) + '" class="flex items-center gap-3 p-2.5 rounded-lg border border-cf-border text-xs">' +
                  '<span class="font-semibold" style="color:var(--text-strong)">Cloudflare</span>' +
                  (a.api_token ? secretDisplayHtml(a.api_token, '/api/settings/' + a.id + '/token/reveal', 'api_token', 'text-cf-gray') : '<span class="badge-invalid">No token set</span>') +
                  '<button onclick="testSavedAccountToken(\\'' + escAttr(aid) + '\\')" class="ml-auto text-blue-400 hover:text-blue-300 text-xs">Validate</button>' +
                  '<button onclick="editAccountToken(\\'' + escAttr(aid) + '\\')" class="text-blue-400 hover:text-blue-300 text-xs ml-1">Edit</button>' +
                  '<button onclick="deleteAccountToken(' + a.id + ',\\'' + escAttr(aid) + '\\')" class="text-red-400 hover:text-red-300 text-xs ml-1">Delete</button>' +
                '</div>' +
                '<div id="acct-token-test-result-' + escAttr(aid) + '" class="flex items-center flex-wrap gap-1 text-xs mt-1"></div>' +
                '<div id="acct-token-msg-' + escAttr(aid) + '" class="mt-1"></div>' +
                // Edit row (hidden)
                '<div id="acct-token-edit-' + escAttr(aid) + '" class="hidden p-3 rounded-lg border border-cf-orange mt-2" style="background:var(--input-bg)">' +
                  '<div class="flex gap-2 items-end flex-wrap">' +
                    '<div class="flex-1"><label class="block text-xs text-cf-gray mb-1">New API Token</label><div class="secret-wrap"><input id="acct-token-' + escAttr(aid) + '" type="password" placeholder="Enter new token" class="w-full px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">' + secretEyeHtml('') + '</div></div>' +
                    '<button onclick="updateAccountToken(\\'' + escAttr(aid) + '\\')" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600">Save</button>' +
                    '<button onclick="cancelEditAccountToken(\\'' + escAttr(aid) + '\\')" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange">Cancel</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              // API Rate Limit
              '<div class="border-t border-cf-border pt-3 pb-3">' +
                '<label class="block text-xs font-semibold mb-1" style="color:var(--text-strong)">API rate limit <span class="font-normal text-cf-gray">(requests / 5 min &mdash; used to pace the Radar advertisement poller)</span>${infoTip('The default Cloudflare API rate limit is <strong>1200 requests / 5 min</strong>. If you need to increase this limit, reach out to your Cloudflare account team.')}</label>' +
                '<div class="flex gap-2">' +
                  '<input id="acct-rl-' + escAttr(aid) + '" type="number" min="1" value="' + (a.api_rate_limit_5min || 1200) + '" class="w-40 px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">' +
                  '<button onclick="updateAccountRateLimit(\\'' + escAttr(aid) + '\\')" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Save</button>' +
                '</div>' +
                '<div id="acct-rl-msg-' + escAttr(aid) + '" class="mt-1"></div>' +
              '</div>' +
              // Activity log retention
              '<div class="border-t border-cf-border pt-3 pb-3">' +
                '<label class="block text-xs font-semibold mb-1" style="color:var(--text-strong)">Activity log retention <span class="font-normal text-cf-gray">(days &mdash; logs older than this are auto-purged; default 180)</span></label>' +
                '<div class="flex gap-2 items-center flex-wrap">' +
                  '<input id="acct-retention-' + escAttr(aid) + '" type="number" min="1" value="' + (a.activity_retention_days || 180) + '" class="w-40 px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">' +
                  '<button onclick="updateAccountRetention(\\'' + escAttr(aid) + '\\')" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Save</button>' +
                  '<button onclick="clearAccountLogs(\\'' + escAttr(aid) + '\\')" class="px-3 py-1.5 border border-cf-border text-red-400 text-xs font-medium rounded-lg hover:border-red-400 transition">Clear logs now</button>' +
                '</div>' +
                '<div id="acct-retention-msg-' + escAttr(aid) + '" class="mt-1"></div>' +
              '</div>' +
              // Prefix advertisement cap
              '<div class="border-t border-cf-border pt-3 pb-3">' +
                '<label class="block text-xs font-semibold mb-1" style="color:var(--text-strong)">Prefix advertisement limit <span class="font-normal text-cf-gray">(max BGP prefixes advertised at once; default 100)</span>${infoTip('Cloudflare gates the number of prefixes an account may advertise concurrently. Advertisements over this limit will fail. Set this to match the entitlement for this account.')}</label>' +
                '<div class="flex gap-2">' +
                  '<input id="acct-caplimit-' + escAttr(aid) + '" type="number" min="1" value="' + (a.prefix_advertise_limit || 100) + '" class="w-40 px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">' +
                  '<button onclick="updateAccountPrefixLimit(\\'' + escAttr(aid) + '\\')" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Save</button>' +
                '</div>' +
                '<div id="acct-caplimit-msg-' + escAttr(aid) + '" class="mt-1"></div>' +
              '</div>' +
              // Advertised-cap alert threshold
              '<div class="border-t border-cf-border pt-3 pb-3">' +
                '<label class="block text-xs font-semibold mb-1" style="color:var(--text-strong)">Advertised-cap alert threshold <span class="font-normal text-cf-gray">(% of the limit at which an approaching-cap notification fires; default 80)</span></label>' +
                '<div class="flex gap-2 items-center">' +
                  '<input id="acct-capthresh-' + escAttr(aid) + '" type="number" min="1" max="100" value="' + (a.prefix_advertise_threshold_pct || 80) + '" class="w-40 px-3 py-2 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">' +
                  '<span class="text-xs text-cf-gray">%</span>' +
                  '<button onclick="updateAccountThreshold(\\'' + escAttr(aid) + '\\')" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Save</button>' +
                '</div>' +
                '<div id="acct-capthresh-msg-' + escAttr(aid) + '" class="mt-1"></div>' +
              '</div>' +
              // Notifications
              '<div class="border-t border-cf-border pt-3 pb-3">' +
                '<label class="block text-xs font-semibold mb-2" style="color:var(--text-strong)">Notifications <span class="font-normal text-cf-gray">(channels &amp; per-event subscriptions for this account)</span></label>' +
                '<div id="acct-notif-' + escAttr(aid) + '" class="text-xs text-cf-gray">Loading...</div>' +
              '</div>' +
              // RIR API Keys
              '<div class="border-t border-cf-border pt-3 pb-3">' +
                '<label class="block text-xs font-semibold mb-2" style="color:var(--text-strong)">RIR API Keys <span class="font-normal text-cf-gray">(optional &mdash; for automated IRR record creation at ARIN / RIPE)</span></label>' +
                '<div id="acct-rir-' + escAttr(aid) + '" class="text-xs text-cf-gray">Loading...</div>' +
              '</div>' +
              // API Access & Integrations
              '<div class="border-t border-cf-border pt-3">' +
                '<label class="block text-xs font-semibold mb-2" style="color:var(--text-strong)">API Access &amp; Integrations <span class="font-normal text-cf-gray">(Query API keys &amp; inbound Cloudflare webhooks)</span></label>' +
                '<div id="acct-integrations-' + escAttr(aid) + '" class="text-xs text-cf-gray">Loading...</div>' +
              '</div>' +
            '</div>' +
          '</div>';
      }).join('') + '</div>';
    }

    function toggleAccountExpand(accountId) {
      var sec = document.getElementById('acct-expand-' + accountId);
      var chev = document.getElementById('acct-chev-' + accountId);
      if (!sec) return;
      if (sec.classList.contains('hidden')) {
        sec.classList.remove('hidden');
        if (chev) chev.style.transform = 'rotate(90deg)';
        loadAccountRirCredentials(accountId);
        loadAccountNotifications(accountId);
        loadAccountIntegrations(accountId);
      } else {
        sec.classList.add('hidden');
        if (chev) chev.style.transform = '';
      }
    }

    function editAccountToken(accountId) {
      var display = document.getElementById('acct-token-display-' + accountId);
      var edit = document.getElementById('acct-token-edit-' + accountId);
      if (display) display.classList.add('hidden');
      if (edit) edit.classList.remove('hidden');
    }

    function cancelEditAccountToken(accountId) {
      var display = document.getElementById('acct-token-display-' + accountId);
      var edit = document.getElementById('acct-token-edit-' + accountId);
      var input = document.getElementById('acct-token-' + accountId);
      if (input) input.value = '';
      if (edit) edit.classList.add('hidden');
      if (display) display.classList.remove('hidden');
    }

    function deleteAccountToken(id, accountId) {
      showConfirm({ title: 'Delete Cloudflare API Token', message: 'Delete the saved API token for this account?', confirmLabel: 'Delete', danger: true, onConfirm: async function() {
        await fetch('/api/settings/' + id + '/token', { method: 'DELETE' });
        await loadAccounts();
        reexpandAccount(accountId);
        showInlineMsg('acct-token-msg-' + accountId, 'API token deleted.', 'success');
      } });
    }

    async function updateAccountToken(accountId) {
      var msgId = 'acct-token-msg-' + accountId;
      var input = document.getElementById('acct-token-' + accountId);
      var token = input ? input.value.trim() : '';
      if (!token) { showInlineMsg(msgId, 'Enter a new API token.', 'error'); return; }
      // Find the account label
      var acct = savedAccounts.find(function(a) { return a.account_id === accountId; });
      var resp = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, account_label: acct ? acct.account_label : '', api_token: token })
      });
      if (resp.ok) {
        if (input) input.value = '';
        await loadAccounts();
        reexpandAccount(accountId);
        showInlineMsg(msgId, 'API token updated.', 'success');
      } else {
        showInlineMsg(msgId, 'Failed to update token.', 'error');
      }
    }

    // Re-open an account's edit section after loadAccounts() re-renders the list
    function reexpandAccount(accountId) {
      var sec = document.getElementById('acct-expand-' + accountId);
      if (sec && sec.classList.contains('hidden')) toggleAccountExpand(accountId);
    }

    async function updateAccountRateLimit(accountId) {
      var msgId = 'acct-rl-msg-' + accountId;
      var input = document.getElementById('acct-rl-' + accountId);
      var val = input ? parseInt(input.value, 10) : 0;
      if (!val || val < 1) { showInlineMsg(msgId, 'Enter a positive number.', 'error'); return; }
      var acct = savedAccounts.find(function(a) { return a.account_id === accountId; });
      var resp = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, account_label: acct ? acct.account_label : '', api_rate_limit_5min: val })
      });
      if (resp.ok) {
        await loadAccounts();
        reexpandAccount(accountId);
        showInlineMsg(msgId, 'Rate limit updated.', 'success');
      } else { showInlineMsg(msgId, 'Failed to update rate limit.', 'error'); }
    }

    async function updateAccountRetention(accountId) {
      var msgId = 'acct-retention-msg-' + accountId;
      var input = document.getElementById('acct-retention-' + accountId);
      var val = input ? parseInt(input.value, 10) : 0;
      if (!val || val < 1) { showInlineMsg(msgId, 'Enter a positive number of days.', 'error'); return; }
      var acct = savedAccounts.find(function(a) { return a.account_id === accountId; });
      var resp = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, account_label: acct ? acct.account_label : '', activity_retention_days: val })
      });
      if (resp.ok) {
        await loadAccounts();
        reexpandAccount(accountId);
        showInlineMsg(msgId, 'Retention updated.', 'success');
      } else { showInlineMsg(msgId, 'Failed to update retention.', 'error'); }
    }

    async function updateAccountPrefixLimit(accountId) {
      var msgId = 'acct-caplimit-msg-' + accountId;
      var input = document.getElementById('acct-caplimit-' + accountId);
      var val = input ? parseInt(input.value, 10) : 0;
      if (!val || val < 1) { showInlineMsg(msgId, 'Enter a positive number.', 'error'); return; }
      var acct = savedAccounts.find(function(a) { return a.account_id === accountId; });
      var resp = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, account_label: acct ? acct.account_label : '', prefix_advertise_limit: val })
      });
      if (resp.ok) {
        await loadAccounts();
        reexpandAccount(accountId);
        showInlineMsg(msgId, 'Advertisement limit updated.', 'success');
      } else { showInlineMsg(msgId, 'Failed to update advertisement limit.', 'error'); }
    }

    async function updateAccountThreshold(accountId) {
      var msgId = 'acct-capthresh-msg-' + accountId;
      var input = document.getElementById('acct-capthresh-' + accountId);
      var val = input ? parseInt(input.value, 10) : 0;
      if (!val || val < 1 || val > 100) { showInlineMsg(msgId, 'Enter a percentage between 1 and 100.', 'error'); return; }
      var acct = savedAccounts.find(function(a) { return a.account_id === accountId; });
      var resp = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, account_label: acct ? acct.account_label : '', prefix_advertise_threshold_pct: val })
      });
      if (resp.ok) {
        await loadAccounts();
        reexpandAccount(accountId);
        showInlineMsg(msgId, 'Alert threshold updated.', 'success');
      } else { showInlineMsg(msgId, 'Failed to update alert threshold.', 'error'); }
    }

    function clearAccountLogs(accountId) {
      showConfirm({ title: 'Clear Activity Logs', message: 'Delete all stored activity, audit, notification, and webhook log entries for this account? This cannot be undone.', confirmLabel: 'Clear logs', danger: true, onConfirm: async function() {
        var msgId = 'acct-retention-msg-' + accountId;
        var resp = await fetch('/api/activity?account_id=' + encodeURIComponent(accountId), { method: 'DELETE' });
        if (resp.ok) {
          var data = await resp.json().catch(function() { return {}; });
          var n = data && typeof data.deleted === 'number' ? data.deleted : 0;
          showInlineMsg(msgId, 'Cleared ' + n + ' log ' + (n === 1 ? 'entry' : 'entries') + '.', 'success');
          activityLogLoaded = false;
          refreshActivityLog();
        } else {
          showInlineMsg(msgId, 'Failed to clear logs.', 'error');
        }
      } });
    }

    // ─── Per-account API Access & Integrations ────────────────────
    async function loadAccountIntegrations(accountId) {
      var el = document.getElementById('acct-integrations-' + accountId);
      if (!el) return;
      try {
        var qs = '?account_id=' + encodeURIComponent(accountId);
        var results = await Promise.all([
          fetch('/api/integrations/api-keys' + qs).then(function(r){ return r.json(); }),
          fetch('/api/integrations/webhooks' + qs).then(function(r){ return r.json(); }),
          fetch('/api/integrations/logpush' + qs).then(function(r){ return r.json(); }).catch(function(){ return {}; })
        ]);
        renderAccountIntegrations(accountId, results[0].keys || [], results[1].webhooks || [], results[2] || {});
      } catch (e) {
        el.innerHTML = '<p class="text-xs text-red-400">Failed to load integrations.</p>';
      }
    }

    function renderAccountIntegrations(accountId, keys, webhooks, logpush) {
      var el = document.getElementById('acct-integrations-' + accountId);
      if (!el) return;
      var aid = escAttr(accountId);
      var webhookUrl = window.location.origin + '/webhooks/cloudflare';
      var html = '';

      html += '<div id="intg-msg-' + aid + '" class="mb-2"></div>';
      html += '<div id="intg-secret-' + aid + '" class="mb-2"></div>';

      // ── API keys (Query API) ──
      html += '<div class="mb-4">';
      html += '<div class="flex items-center justify-between mb-2">' +
        '<span class="text-xs font-semibold text-cf-gray">Query API keys</span>' +
        '<button onclick="showApiKeyForm(\\'' + aid + '\\')" class="px-2 py-0.5 text-xs font-semibold rounded border border-cf-border text-cf-gray hover:border-cf-orange hover:text-cf-orange">+ Create Key</button>' +
      '</div>';
      html += '<div class="space-y-1 mb-2">';
      if (keys.length === 0) {
        html += '<div class="text-xs text-cf-gray">No API keys yet.</div>';
      } else {
        keys.forEach(function(k) {
          var used = k.last_used_at ? ('last used ' + escHtml(k.last_used_at)) : 'never used';
          var isAdmin = k.scopes && k.scopes.indexOf('write') >= 0;
          var scopeBadge = isAdmin
            ? '<span class="al-badge al-badge-yellow" style="font-size:0.6rem;padding:1px 6px">Admin</span> '
            : '<span class="al-badge al-badge-blue" style="font-size:0.6rem;padding:1px 6px">Read-only</span> ';
          html += '<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-cf-border text-xs">' +
            '<div class="min-w-0">' +
              scopeBadge +
              '<span style="color:var(--text-strong)" class="font-medium">' + escHtml(k.name) + '</span> ' +
              '<span class="font-mono text-cf-gray">' + escHtml(k.key_prefix) + '&hellip;</span> ' +
              '<span class="text-cf-gray">(' + used + ')</span>' +
            '</div>' +
            '<button onclick="deleteAccountApiKey(' + k.id + ', \\'' + aid + '\\')" class="text-xs text-cf-gray hover:text-red-400">Revoke</button>' +
          '</div>';
        });
      }
      html += '</div>';
      // Hidden create key form
      html += '<div id="intg-key-form-' + aid + '" class="hidden border border-cf-border rounded-lg p-3 space-y-2">';
      html += '<div class="grid grid-cols-2 gap-2">';
      html += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Key Name</label>' +
        '<input id="intg-key-name-' + aid + '" type="text" placeholder="Key name (e.g. monitoring)" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none"></div>';
      html += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Scope</label>' +
        '<select id="intg-key-scope-' + aid + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">' +
        '<option value="read">Read-only</option>' +
        '<option value="admin">Admin (read + write)</option>' +
        '</select></div>';
      html += '</div>';
      html += '<div class="flex gap-2 items-center">' +
        '<button onclick="createAccountApiKey(\\'' + aid + '\\')" class="px-3 py-1 bg-cf-orange text-white text-xs font-semibold rounded-lg hover:opacity-90">Create Key</button>' +
        '<button onclick="hideApiKeyForm(\\'' + aid + '\\')" class="px-3 py-1 text-xs text-cf-gray hover:text-white">Cancel</button>' +
      '</div>';
      html += '</div>';
      html += '</div>';

      // ── Inbound webhooks ──
      var hasLogpush = webhooks.some(function(w) { return w.type === 'logpush'; });
      var jobs = (logpush && logpush.jobs) || [];
      html += '<div class="pt-3 border-t border-cf-border">';
      html += '<div class="flex items-center justify-between mb-2">' +
        '<span class="text-xs font-semibold text-cf-gray">Inbound Cloudflare webhooks</span>' +
      '</div>';
      html += '<div class="flex items-center gap-1 text-xs text-cf-gray mb-2">Destination URL: <span class="font-mono" style="color:var(--text-strong)">' + escHtml(webhookUrl) + '</span>' + copyIcon(webhookUrl) + '</div>';
      html += '<div class="space-y-1 mb-2">';
      if (webhooks.length === 0) {
        html += '<div class="text-xs text-cf-gray">No webhooks yet.</div>';
      } else {
        webhooks.forEach(function(w) {
          var seen = w.last_seen_at ? ('last seen ' + escHtml(w.last_seen_at)) : 'never received';
          var typeBadge = w.type === 'logpush'
            ? '<span class="al-badge al-badge-yellow" style="font-size:0.6rem;padding:1px 6px">Logpush</span> '
            : '<span class="al-badge al-badge-blue" style="font-size:0.6rem;padding:1px 6px">Notification</span> ';
          var jobInfo = '';
          if (w.type === 'logpush' && jobs.length) {
            jobs.forEach(function(j) {
              var state = j.enabled ? 'enabled' : 'disabled';
              var err = j.last_error || j.error_message;
              jobInfo += ' <span class="text-cf-gray">&middot; Job #' + escHtml(String(j.id)) + ' (' + escHtml(state) + ')</span>';
              if (err) jobInfo += ' <span class="text-red-400">' + escHtml(String(err)) + '</span>';
            });
          } else if (w.type === 'logpush' && logpush && logpush.error) {
            jobInfo += ' <span class="text-red-400">&middot; ' + escHtml(logpush.error) + '</span>';
          }
          var action = w.type === 'logpush'
            ? '<button onclick="disableAccountLogpush(\\'' + aid + '\\')" class="text-xs text-cf-gray hover:text-red-400 shrink-0">Disable</button>'
            : '<button onclick="deleteAccountWebhook(' + w.id + ', \\'' + aid + '\\')" class="text-xs text-cf-gray hover:text-red-400 shrink-0">Revoke</button>';
          html += '<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-cf-border text-xs">' +
            '<div class="min-w-0">' +
              typeBadge +
              '<span style="color:var(--text-strong)" class="font-medium">' + escHtml(w.name) + '</span> ' +
              '<span class="text-cf-gray">(' + seen + ')</span>' +
              jobInfo +
            '</div>' +
            action +
          '</div>';
        });
      }
      html += '</div>';
      // Show Cloudflare-side logpush job status when jobs exist but no local logpush webhook
      if (!hasLogpush && jobs.length > 0) {
        html += '<div class="space-y-1 mb-2">';
        jobs.forEach(function(j) {
          var state = j.enabled ? 'enabled' : 'disabled';
          var err = j.last_error || j.error_message;
          var jobDetail = '<span class="text-cf-gray">Job #' + escHtml(String(j.id)) + ' (' + escHtml(state) + ')</span>';
          if (err) jobDetail += ' <span class="text-red-400">' + escHtml(String(err)) + '</span>';
          html += '<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-cf-border text-xs">' +
            '<div class="min-w-0">' +
              '<span class="al-badge al-badge-yellow" style="font-size:0.6rem;padding:1px 6px">Logpush</span> ' +
              '<span style="color:var(--text-strong)" class="font-medium">Audit Logs (external)</span> ' +
              jobDetail +
            '</div>' +
            '<button onclick="disableAccountLogpush(\\'' + aid + '\\')" class="text-xs text-cf-gray hover:text-red-400 shrink-0">Disable</button>' +
          '</div>';
        });
        html += '</div>';
      } else if (!hasLogpush && logpush && logpush.error) {
        html += '<div class="text-xs text-red-400 mb-2">' + escHtml(logpush.error) + '</div>';
      }
      // Enable Audit Log Streaming button (only when no logpush webhook and no active jobs)
      if (!hasLogpush && jobs.length === 0) {
        html += '<div class="mt-2">' +
          '<button onclick="enableAccountLogpush(\\'' + aid + '\\')" class="px-3 py-1 text-xs font-semibold rounded border border-cf-border text-cf-gray hover:border-cf-orange hover:text-cf-orange">Enable Audit Log Streaming</button>' +
          '<div class="text-[10px] text-cf-gray mt-1">Streams Audit Logs v2 so the Activity panel loads instantly (Enterprise, requires Logs Write).</div>' +
        '</div>';
      }
      html += '</div>';

      el.innerHTML = html;
    }

    function showApiKeyForm(accountId) {
      var f = document.getElementById('intg-key-form-' + accountId);
      if (f) f.classList.remove('hidden');
    }

    function hideApiKeyForm(accountId) {
      var f = document.getElementById('intg-key-form-' + accountId);
      if (f) f.classList.add('hidden');
    }

    // Show a generated secret exactly once (it cannot be retrieved again).
    function showIntegrationSecret(accountId, label, value) {
      var el = document.getElementById('intg-secret-' + accountId);
      if (!el) return;
      el.innerHTML = '<div class="px-3 py-2.5 rounded-lg border border-cf-orange" style="background:rgba(246,130,31,0.08)">' +
        '<div class="text-xs font-semibold mb-1" style="color:var(--text-strong)">' + escHtml(label) + ' &mdash; copy it now, it will not be shown again</div>' +
        '<div class="flex items-center gap-2">' +
          '<code class="flex-1 font-mono text-sm break-all" style="color:var(--text-strong)">' + escHtml(value) + '</code>' +
          '<button onclick="copyToClipboard(this,\\'' + escAttr(value) + '\\')" class="px-3 py-1 text-xs border border-cf-border rounded-lg hover:border-cf-orange hover:text-cf-orange shrink-0">Copy</button>' +
          '<span class="inline-msg-close" onclick="this.parentNode.parentNode.parentNode.innerHTML=\\'\\'" role="button" aria-label="Dismiss">&times;</span>' +
        '</div>' +
      '</div>';
    }

    async function createAccountApiKey(accountId) {
      var input = document.getElementById('intg-key-name-' + accountId);
      var scopeSel = document.getElementById('intg-key-scope-' + accountId);
      var name = input ? input.value.trim() : '';
      var scopes = scopeSel && scopeSel.value === 'admin' ? ['read', 'write'] : ['read'];
      var resp = await fetch('/api/integrations/api-keys', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, name: name, scopes: scopes })
      });
      var d = await resp.json();
      if (resp.ok && d.ok) {
        if (input) input.value = '';
        await loadAccountIntegrations(accountId);
        showIntegrationSecret(accountId, 'API key', d.key);
      } else {
        showInlineMsg('intg-msg-' + accountId, d.error || 'Failed to create key', 'error');
      }
    }

    async function deleteAccountApiKey(id, accountId) {
      showConfirm({ title: 'Revoke API key', message: 'Revoke this API key? Clients using it will stop working immediately.', confirmLabel: 'Revoke', danger: true, onConfirm: async function() {
        await fetch('/api/integrations/api-keys/' + id, { method: 'DELETE' });
        await loadAccountIntegrations(accountId);
        showInlineMsg('intg-msg-' + accountId, 'API key revoked.', 'success');
      } });
    }

    async function enableAccountLogpush(accountId) {
      showInlineMsg('intg-msg-' + accountId, 'Enabling audit log streaming…', 'success');
      try {
        var resp = await fetch('/api/integrations/logpush', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account_id: accountId })
        });
        var d = await resp.json();
        if (resp.ok && d.ok && d.auto) {
          await loadAccountIntegrations(accountId);
          showInlineMsg('intg-msg-' + accountId, 'Logpush job created (#' + escHtml(String(d.job_id)) + '). Audit logs will begin streaming shortly.', 'success');
          if (d.secret) showIntegrationSecret(accountId, 'Logpush webhook secret', d.secret);
        } else if (resp.ok && d.ok) {
          await loadAccountIntegrations(accountId);
          showInlineMsg('intg-msg-' + accountId, 'Automatic setup failed: ' + escHtml(d.error || 'unknown error') + '. Create a Logpush job for the Audit Logs v2 dataset in the Cloudflare dashboard using the HTTP destination below.', 'error');
          if (d.destination) showIntegrationSecret(accountId, 'Logpush HTTP destination URL (dataset: audit_logs_v2)', d.destination);
        } else {
          showInlineMsg('intg-msg-' + accountId, d.error || 'Failed to enable audit log streaming', 'error');
        }
      } catch (e) {
        showInlineMsg('intg-msg-' + accountId, 'Failed to enable audit log streaming: ' + (e.message || 'request failed'), 'error');
      }
    }

    async function deleteAccountWebhook(id, accountId) {
      showConfirm({ title: 'Revoke webhook secret', message: 'Revoke this webhook secret? Cloudflare notifications using it will be rejected.', confirmLabel: 'Revoke', danger: true, onConfirm: async function() {
        await fetch('/api/integrations/webhooks/' + id, { method: 'DELETE' });
        await loadAccountIntegrations(accountId);
        showInlineMsg('intg-msg-' + accountId, 'Webhook secret revoked.', 'success');
      } });
    }

    async function disableAccountLogpush(accountId) {
      showConfirm({ title: 'Disable audit log streaming', message: 'Disable audit log streaming? The Logpush job and its webhook secret will be deleted.', confirmLabel: 'Disable', danger: true, onConfirm: async function() {
        showInlineMsg('intg-msg-' + accountId, 'Disabling audit log streaming…', 'success');
        try {
          var resp = await fetch('/api/integrations/logpush', {
            method: 'DELETE', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId })
          });
          var d = await resp.json();
          if (resp.ok && d.ok) {
            await loadAccountIntegrations(accountId);
            showInlineMsg('intg-msg-' + accountId, 'Audit log streaming disabled.', 'success');
          } else {
            showInlineMsg('intg-msg-' + accountId, d.error || 'Failed to disable audit log streaming', 'error');
          }
        } catch (e) {
          showInlineMsg('intg-msg-' + accountId, 'Failed to disable audit log streaming: ' + (e.message || 'request failed'), 'error');
        }
      } });
    }

    // ─── Per-account Notifications ────────────────────────────────
    async function loadAccountNotifications(accountId) {
      var el = document.getElementById('acct-notif-' + accountId);
      if (!el) return;
      try {
        var qs = '?account_id=' + encodeURIComponent(accountId);
        var results = await Promise.all([
          fetch('/api/notifications/channels' + qs).then(function(r){ return r.json(); }),
          fetch('/api/notifications/subscriptions' + qs).then(function(r){ return r.json(); })
        ]);
        var channels = results[0].channels || [];
        _notifMtls = results[0].mtls_certificates || [];
        var events = results[1].events || {};
        var subs = results[1].subscriptions || [];
        el.innerHTML = renderNotifConfig(accountId, channels, events, subs);
      } catch (e) {
        el.innerHTML = '<span class="text-red-400">Failed to load notifications</span>';
      }
    }

    // ─── Webhook authentication / mTLS fields (shared by the add and edit forms) ───
    // p = element id prefix ('notif-' add form, 'ch-edit-' edit form), s = id suffix (account id / channel id).
    var _notifMtls = [];
    var WH_INPUT = 'w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white';
    var WH_SIGNING_MODES = ['signature', 'standard', 'standard-ed25519'];
    var WH_AUTH_MODES = [
      ['authorization', 'Authorization: Bearer', 'Bearer'],
      ['cf-webhook-auth', 'cf-webhook-auth header (native Cloudflare)', 'cf-webhook-auth'],
      ['signature', 'HMAC-SHA256 signature (prefix-mgr-signature)', 'HMAC signature'],
      ['standard', 'Standard Webhooks HMAC (whsec_)', 'Standard Webhooks HMAC'],
      ['standard-ed25519', 'Standard Webhooks Ed25519 (public key)', 'Standard Webhooks Ed25519'],
      ['access-service-token', 'Cloudflare Access service token', 'Access service token']
    ];
    var WH_AUTH_TIP = '${infoTip('How the receiver authenticates Prefix Manager (https only, redirects are not followed, 10 s timeout). Every request carries <strong>prefix-mgr-id</strong>, a delivery ID that stays the same across retries: use it to drop duplicates.<br><strong>Bearer</strong> / <strong>cf-webhook-auth</strong>: the token is sent in that header.<br><strong>HMAC signature</strong>: prefix-mgr-signature: t=&lt;unix&gt;,id=&lt;id&gt;,v1=&lt;hex&gt;,v2=&lt;hex&gt; where v1 = HMAC-SHA256(secret, t.body) and v2 = HMAC-SHA256(secret, id.t.body).<br><strong>Standard Webhooks</strong>: webhook-id, webhook-timestamp and webhook-signature, signed with a whsec_ secret (HMAC) or an Ed25519 key whose whpk_ public key the receiver verifies with.<br><strong>Access service token</strong>: CF-Access-Client-Id / CF-Access-Client-Secret.<br>Signing modes generate a secret when the field is empty. <strong>Rotate</strong> keeps the previous secret valid for the hours given, so the receiver can switch over.')}';

    function whAuthLabel(mode) {
      var m = mode || 'authorization';
      for (var i = 0; i < WH_AUTH_MODES.length; i++) if (WH_AUTH_MODES[i][0] === m) return WH_AUTH_MODES[i][2];
      return m;
    }

    function whAuthSelectHtml(p, s, mode) {
      var m = mode || 'authorization';
      return '<div><label class="block text-xs font-medium text-cf-gray mb-1">Authentication' + WH_AUTH_TIP + '</label>' +
        '<select id="' + p + 'auth-' + s + '" onchange="onWhAuthMode(\\'' + p + '\\',\\'' + s + '\\')" class="' + WH_INPUT + '">' +
        WH_AUTH_MODES.map(function(o) { return '<option value="' + o[0] + '"' + (o[0] === m ? ' selected' : '') + '>' + escHtml(o[1]) + '</option>'; }).join('') +
        '</select></div>';
    }

    // Access client ID, mTLS picker and (edit form only) rotation controls.
    function whExtraFieldsHtml(p, s, cfg, aid, editing) {
      var mt = cfg.mtls || '';
      var known = !!mt && _notifMtls.indexOf(mt) >= 0;
      var html = '<div id="' + p + 'acid-wrap-' + s + '" class="hidden"><label class="block text-xs font-medium text-cf-gray mb-1">Access client ID</label>' +
        '<input id="' + p + 'acid-' + s + '" type="text" value="' + escAttr(cfg.access_client_id || '') + '" class="' + WH_INPUT + '" placeholder="….access"></div>';
      html += '<div><label class="flex items-center gap-1 text-xs font-medium text-cf-gray mb-1"><input type="checkbox" id="' + p + 'mtls-on-' + s + '" onchange="onWhMtlsToggle(\\'' + p + '\\',\\'' + s + '\\')"' +
        (known ? ' checked' : '') + (_notifMtls.length ? '' : ' disabled') + '> Enable mTLS</label>' +
        (_notifMtls.length
          ? '<select id="' + p + 'mtls-' + s + '" class="' + WH_INPUT + '"' + (known ? '' : ' disabled') + '>' +
            _notifMtls.map(function(n) { return '<option value="' + escAttr(n) + '"' + (n === mt ? ' selected' : '') + '>' + escHtml(n) + '</option>'; }).join('') + '</select>'
          : '<div class="text-[10px] text-cf-gray">No MTLS_* certificate bindings on this Worker. Add one in wrangler.toml ([[mtls_certificates]]).</div>') +
        (mt && !known ? '<div class="text-[10px] text-red-400">Binding ' + escHtml(mt) + ' is no longer configured, so deliveries fail. Saving turns mTLS off unless you pick another certificate.</div>' : '') +
        '</div>';
      if (editing) {
        html += '<div id="' + p + 'rot-wrap-' + s + '" class="hidden"><label class="block text-xs font-medium text-cf-gray mb-1">Keep previous secret valid for (hours)</label>' +
          '<div class="flex gap-2"><input id="' + p + 'keep-' + s + '" type="number" min="0" max="168" value="24" class="' + WH_INPUT + '">' +
          '<button type="button" onclick="rotateWebhookChannel(' + s + ',\\'' + aid + '\\')" class="px-2 text-xs font-semibold rounded border border-cf-border text-cf-orange whitespace-nowrap hover:border-cf-orange">Rotate secret / key</button></div></div>';
      }
      return html;
    }

    // Secret field, Access client ID and rotation controls depend on the auth mode.
    function onWhAuthMode(p, s) {
      var sel = document.getElementById(p + 'auth-' + s);
      if (!sel) return;
      var m = sel.value, signing = WH_SIGNING_MODES.indexOf(m) >= 0;
      var f2w = document.getElementById(p + 'f2-wrap-' + s), acid = document.getElementById(p + 'acid-wrap-' + s);
      var rot = document.getElementById(p + 'rot-wrap-' + s), lbl = document.getElementById(p + 'f2-label-' + s);
      if (f2w) f2w.classList.toggle('hidden', m === 'standard-ed25519');
      if (acid) acid.classList.toggle('hidden', m !== 'access-service-token');
      if (rot) rot.classList.toggle('hidden', !signing);
      if (lbl) lbl.textContent = m === 'access-service-token' ? 'Access client secret' : m === 'standard' ? 'Secret (whsec_…, empty = generate)'
        : signing ? 'Secret (empty = generate)' : 'Token (optional)';
    }

    function onWhMtlsToggle(p, s) {
      var sel = document.getElementById(p + 'mtls-' + s), on = document.getElementById(p + 'mtls-on-' + s);
      if (sel && on) sel.disabled = !on.checked;
    }

    function whConfigFrom(p, s, url, token) {
      var m = document.getElementById(p + 'auth-' + s).value;
      var config = { url: url, token: token, auth_header: m };
      if (m === 'access-service-token') config.access_client_id = (document.getElementById(p + 'acid-' + s).value || '').trim();
      var on = document.getElementById(p + 'mtls-on-' + s), sel = document.getElementById(p + 'mtls-' + s);
      config.mtls = on && on.checked && sel ? sel.value : '';
      return config;
    }

    // A secret / public key generated by the server is shown once, until dismissed.
    function showWhGenerated(accountId, d) {
      var el = document.getElementById('notif-gen-' + accountId);
      if (!el || !d || !(d.public_key || d.secret)) return;
      var isKey = !!d.public_key, v = d.public_key || d.secret;
      el.innerHTML = '<div class="border border-cf-border rounded-lg p-2 text-xs space-y-1">' +
        '<div class="flex items-center justify-between"><span class="font-semibold" style="color:var(--text-strong)">' + (isKey ? 'Ed25519 public key for the receiver' : 'Generated signing secret') + '</span>' +
        '<span class="cursor-pointer text-cf-gray hover:text-white" role="button" aria-label="Dismiss" onclick="document.getElementById(\\'notif-gen-' + escAttr(accountId) + '\\').innerHTML=\\'\\'">&times;</span></div>' +
        '<div class="text-cf-gray">' + (isKey ? 'The receiver verifies the v1a signatures in webhook-signature with this key. The private key never leaves the Worker.'
          : 'Configure this secret on the receiver. It is stored masked; use the eye button in the channel edit form to reveal it again.') + '</div>' +
        '<div class="flex items-center gap-1"><code class="font-mono break-all">' + escHtml(v) + '</code>' + copyIcon(v) + '</div></div>';
    }

    function rotateWebhookChannel(channelId, accountId) {
      var keepEl = document.getElementById('ch-edit-keep-' + channelId);
      var h = Math.max(0, Math.min(168, parseInt(keepEl ? keepEl.value : '0', 10) || 0));
      showConfirm({
        title: 'Rotate secret / key',
        message: 'Generate a new secret / key for this channel?' + (h ? ' The previous one stays valid for ' + h + ' h.' : ' The previous one stops working immediately.'),
        confirmLabel: 'Rotate', danger: !h,
        onConfirm: async function() {
          var resp = await fetch('/api/notifications/channels/' + channelId, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rotate: true, keep_previous_hours: h })
          });
          var d = await resp.json();
          if (!d.ok) { showInlineMsg('notif-msg-' + accountId, d.error || 'Rotation failed', 'error'); return; }
          await loadAccountNotifications(accountId);
          showInlineMsg('notif-msg-' + accountId, 'Secret rotated.', 'success');
          showWhGenerated(accountId, d);
        }
      });
    }

    function renderNotifConfig(accountId, channels, events, subs) {
      var aid = escAttr(accountId);
      var html = '';

      // Inline status message area
      html += '<div id="notif-msg-' + aid + '" class="mb-2"></div>';
      html += '<div id="notif-gen-' + aid + '" class="mb-2"></div>';

      // Notification channels header + add button
      html += '<div class="flex items-center justify-between mb-2">' +
        '<span class="text-xs font-semibold text-cf-gray">Notification Channels</span>' +
        '<button onclick="showNotifChannelForm(\\'' + aid + '\\')" class="px-2 py-0.5 text-xs font-semibold rounded border border-cf-border text-cf-gray hover:border-cf-orange hover:text-cf-orange">+ Add Channel</button>' +
      '</div>';

      // Existing channels
      html += '<div class="space-y-1 mb-2">';
      if (channels.length === 0) {
        html += '<div class="text-xs text-cf-gray">No channels configured.</div>';
      } else {
        channels.forEach(function(ch) {
          var cfg = ch.config || {};
          var target = cfg.email || cfg.url || cfg.integration_key || '';
          var typeBadge = '<span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-900 text-blue-300 uppercase font-semibold">' + escHtml(ch.type) + '</span>' +
            (ch.type === 'email' ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-cf-border text-cf-gray uppercase font-semibold">' + escHtml(cfg.provider === 'cloudflare' ? 'cloudflare' : 'resend') + '</span>' : '') +
            (ch.type === 'webhook' ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-cf-border text-cf-gray font-semibold">' + escHtml(whAuthLabel(cfg.auth_header)) + '</span>' +
              (cfg.mtls ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-cf-border text-cf-gray font-semibold">mTLS ' + escHtml(cfg.mtls) + '</span>' : '') : '');
          var whNotes = ch.type !== 'webhook' ? '' :
            (cfg.previous_until ? '<div class="text-[10px] text-yellow-400">Previous secret still signed with until ' + escHtml(new Date(cfg.previous_until).toLocaleString()) + '</div>' : '') +
            (cfg.public_key ? '<div class="flex items-center gap-1 text-[10px] text-cf-gray">Public key for the receiver: <span class="font-mono break-all">' + escHtml(cfg.public_key) + '</span>' + copyIcon(cfg.public_key) + '</div>' : '');
          html += '<div class="flex items-center gap-3 px-3 py-2 rounded-lg border border-cf-border">' +
            typeBadge +
            '<span class="text-sm font-medium" style="color:var(--text-strong)">' + escHtml(ch.name) + '</span>' +
            '<span class="text-xs text-cf-gray font-mono">' + escHtml(target) + '</span>' +
            (ch.enabled ? '' : '<span class="badge-invalid">disabled</span>') +
            '<button onclick="startEditChannel(' + ch.id + ')" class="ml-auto text-cf-orange hover:underline text-xs">Edit</button>' +
            '<button onclick="testNotifChannel(' + ch.id + ',\\'' + aid + '\\')" class="text-cf-orange hover:underline text-xs">Test</button>' +
            '<button onclick="deleteNotifChannel(' + ch.id + ',\\'' + aid + '\\')" class="text-xs text-cf-gray hover:text-red-400">Delete</button>' +
          '</div>' +
          (whNotes ? '<div class="px-3 space-y-0.5">' + whNotes + '</div>' : '');
          // Inline edit form (hidden by default)
          var editFields = '';
          editFields += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Name</label>' +
            '<input id="ch-edit-name-' + ch.id + '" type="text" value="' + escAttr(ch.name) + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="Label"></div>';
          if (ch.type === 'email') {
            editFields += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Email address</label>' +
              '<input id="ch-edit-f1-' + ch.id + '" type="text" value="' + escAttr(cfg.email || '') + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="alerts@example.com"></div>';
            editFields += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Send via</label>' +
              '<select id="ch-edit-prov-' + ch.id + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white">' +
                '<option value="resend"' + (cfg.provider === 'cloudflare' ? '' : ' selected') + '>Resend</option>' +
                '<option value="cloudflare"' + (cfg.provider === 'cloudflare' ? ' selected' : '') + '>Cloudflare Email</option>' +
              '</select></div>';
          } else if (ch.type === 'webhook') {
            editFields += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Webhook URL (https)</label>' +
              '<input id="ch-edit-f1-' + ch.id + '" type="text" value="' + escAttr(cfg.url || '') + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="https://…"></div>';
            editFields += whAuthSelectHtml('ch-edit-', ch.id, cfg.auth_header);
            editFields += '<div id="ch-edit-f2-wrap-' + ch.id + '"><label id="ch-edit-f2-label-' + ch.id + '" class="block text-xs font-medium text-cf-gray mb-1">Token (optional)</label>' +
              '<div class="secret-wrap"><input id="ch-edit-f2-' + ch.id + '" type="password" value="' + escAttr(cfg.token || '') + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="Secret / token">' + secretEyeHtml('data-reveal-url="/api/notifications/channels/' + ch.id + '/reveal"') + '</div></div>';
            editFields += whExtraFieldsHtml('ch-edit-', ch.id, cfg, aid, true);
          } else {
            editFields += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Integration key</label>' +
              '<div class="secret-wrap"><input id="ch-edit-f1-' + ch.id + '" type="password" value="' + escAttr(cfg.integration_key || '') + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="PagerDuty integration key">' + secretEyeHtml('data-reveal-url="/api/notifications/channels/' + ch.id + '/reveal"') + '</div></div>';
          }
          html += '<div id="ch-edit-' + ch.id + '" class="hidden border border-cf-border rounded-lg p-3 space-y-2">' +
            '<div class="grid grid-cols-1 md:grid-cols-3 gap-2">' + editFields + '</div>' +
            '<div class="flex gap-2 items-center">' +
              '<button onclick="saveChannelConfig(' + ch.id + ',\\'' + escAttr(ch.type) + '\\',\\'' + aid + '\\')" class="px-3 py-1 bg-cf-orange text-white text-xs font-semibold rounded-lg hover:opacity-90">Save</button>' +
              '<button onclick="cancelEditChannel(' + ch.id + ')" class="px-3 py-1 text-xs text-cf-gray hover:text-white">Cancel</button>' +
            '</div>' +
          '</div>';
        });
      }
      html += '</div>';

      // Add channel form (hidden by default)
      html += '<div id="notif-form-' + aid + '" class="hidden border border-cf-border rounded-lg p-3 space-y-2 mb-3">';
      html += '<div class="grid grid-cols-1 md:grid-cols-3 gap-2">';
      html += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Type</label>' +
          '<select id="notif-type-' + aid + '" onchange="onNotifTypeChange(\\'' + aid + '\\')" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white">' +
            '<option value="email">Email</option><option value="webhook">Webhook</option><option value="pagerduty">PagerDuty</option>' +
          '</select></div>';
      html += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Name</label><input id="notif-name-' + aid + '" type="text" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="Label"></div>';
      html += '<div id="notif-f1-wrap-' + aid + '"><label class="block text-xs font-medium text-cf-gray mb-1" id="notif-f1-label-' + aid + '">Email address</label><input id="notif-f1-' + aid + '" type="text" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="alerts@example.com"></div>';
      html += '</div>';
      html += '<div id="notif-wh-wrap-' + aid + '" class="hidden grid grid-cols-1 md:grid-cols-3 gap-2">' +
        whAuthSelectHtml('notif-', aid, 'authorization') +
        '<div id="notif-f2-wrap-' + aid + '"><label id="notif-f2-label-' + aid + '" class="block text-xs font-medium text-cf-gray mb-1">Token (optional)</label><div class="secret-wrap"><input id="notif-f2-' + aid + '" type="password" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="Secret / token">' + secretEyeHtml('') + '</div></div>' +
        whExtraFieldsHtml('notif-', aid, {}, aid, false) +
      '</div>';
      html += '<div id="notif-prov-wrap-' + aid + '"><label class="block text-xs font-medium text-cf-gray mb-1">Send via</label>' +
        '<select id="notif-prov-' + aid + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white">' +
          '<option value="resend">Resend (RESEND_API_KEY)</option>' +
          '<option value="cloudflare">Cloudflare Email (send_email binding)</option>' +
        '</select></div>';
      html += '<div class="flex gap-2 items-center">' +
        '<button onclick="addNotifChannel(\\'' + aid + '\\')" class="px-3 py-1 bg-cf-orange text-white text-xs font-semibold rounded-lg hover:opacity-90">Save Channel</button>' +
        '<button onclick="hideNotifChannelForm(\\'' + aid + '\\')" class="px-3 py-1 text-xs text-cf-gray hover:text-white">Cancel</button>' +
      '</div>';
      html += '</div>';

      // Subscriptions matrix
      var subMap = {};
      subs.forEach(function(s) { subMap[s.event_type] = s; });
      var configuredCount = subs.filter(function(s) { return s.channel_ids && s.channel_ids.length > 0; }).length;
      var subsCollapsed = configuredCount > 0;
      html += '<div class="flex items-center gap-1 cursor-pointer mb-1" onclick="toggleNotifSubs(\\'' + aid + '\\')">' +
        '<span id="notif-subs-chev-' + aid + '" class="chevron text-cf-gray text-xs' + (subsCollapsed ? '' : ' open') + '">&#9654;</span>' +
        '<span class="text-xs font-semibold text-cf-gray">Event subscriptions</span>' +
        (configuredCount > 0 ? '<span class="text-xs text-cf-gray font-normal ml-1">(' + configuredCount + ' configured)</span>' : '') +
      '</div>';
      html += '<div id="notif-subs-body-' + aid + '"' + (subsCollapsed ? ' class="hidden"' : '') + '>';
      if (channels.length === 0) {
        html += '<div class="text-xs text-cf-gray">Add a channel to subscribe to events.</div>';
      } else {
        html += '<div class="space-y-1">';
        Object.keys(events).forEach(function(evt) {
          var sub = subMap[evt] || { channel_ids: [], enabled: true };
          var chBoxes = channels.map(function(ch) {
            var checked = (sub.channel_ids || []).indexOf(ch.id) !== -1 ? ' checked' : '';
            return '<label class="inline-flex items-center gap-1 mr-2 text-xs">' +
              '<input type="checkbox" data-evt="' + escAttr(evt) + '" data-ch="' + ch.id + '" class="notif-sub-' + aid + '"' + checked + '>' +
              '<span>' + escHtml(ch.name || ch.type) + '</span></label>';
          }).join('');
          html += '<div class="flex items-start gap-2 p-2 rounded-lg border border-cf-border text-xs">' +
            '<span class="font-medium" style="min-width:180px;color:var(--text-strong)">' + escHtml(events[evt]) + '</span>' +
            '<div class="flex flex-wrap">' + chBoxes + '</div>' +
          '</div>';
        });
        html += '</div>';
        html += '<button onclick="saveNotifSubs(\\'' + aid + '\\')" class="mt-2 px-3 py-1 bg-cf-orange text-white text-xs font-semibold rounded-lg hover:opacity-90">Save subscriptions</button>';
      }
      html += '</div>';

      return html;
    }

    function onNotifTypeChange(accountId) {
      var t = document.getElementById('notif-type-' + accountId).value;
      var f1label = document.getElementById('notif-f1-label-' + accountId);
      var f1 = document.getElementById('notif-f1-' + accountId);
      var whWrap = document.getElementById('notif-wh-wrap-' + accountId);
      var provWrap = document.getElementById('notif-prov-wrap-' + accountId);
      if (provWrap) provWrap.classList.toggle('hidden', t !== 'email');
      whWrap.classList.toggle('hidden', t !== 'webhook');
      if (t === 'email') { f1label.textContent = 'Email address'; f1.placeholder = 'alerts@example.com'; }
      else if (t === 'webhook') { f1label.textContent = 'Webhook URL (https)'; f1.placeholder = 'https://…'; onWhAuthMode('notif-', accountId); }
      else { f1label.textContent = 'Integration key'; f1.placeholder = 'PagerDuty integration key'; }
    }

    async function addNotifChannel(accountId) {
      var type = document.getElementById('notif-type-' + accountId).value;
      var name = document.getElementById('notif-name-' + accountId).value.trim();
      var f1 = document.getElementById('notif-f1-' + accountId).value.trim();
      var f2 = document.getElementById('notif-f2-' + accountId).value.trim();
      var config = {};
      if (type === 'email') {
        config.email = f1;
        var provSel = document.getElementById('notif-prov-' + accountId);
        config.provider = provSel ? provSel.value : 'resend';
      }
      else if (type === 'webhook') config = whConfigFrom('notif-', accountId, f1, f2);
      else config.integration_key = f1;
      if (!f1) { showInlineMsg('notif-msg-' + accountId, 'Enter the channel target.', 'error'); return; }
      var resp = await fetch('/api/notifications/channels', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, type: type, name: name, config: config })
      });
      var d = await resp.json();
      if (resp.ok) {
        await loadAccountNotifications(accountId);
        showInlineMsg('notif-msg-' + accountId, 'Channel added.', 'success');
        showWhGenerated(accountId, d);
      } else {
        showInlineMsg('notif-msg-' + accountId, d.error || 'Failed to add channel', 'error');
      }
    }

    async function deleteNotifChannel(id, accountId) {
      showConfirm({ title: 'Delete Channel', message: 'Delete this channel?', confirmLabel: 'Delete', danger: true, onConfirm: async function() {
        await fetch('/api/notifications/channels/' + id, { method: 'DELETE' });
        await loadAccountNotifications(accountId);
        showInlineMsg('notif-msg-' + accountId, 'Channel deleted.', 'success');
      } });
    }

    async function testNotifChannel(id, accountId) {
      var resp = await fetch('/api/notifications/channels/' + id + '/test', { method: 'POST' });
      var d = await resp.json();
      if (resp.ok) showInlineMsg('notif-msg-' + accountId, 'Test notification sent.', 'success');
      else showInlineMsg('notif-msg-' + accountId, 'Test failed: ' + (d.error || 'unknown'), 'error');
    }

    function startEditChannel(channelId) {
      var form = document.getElementById('ch-edit-' + channelId);
      if (form) form.classList.remove('hidden');
      onWhAuthMode('ch-edit-', channelId);
    }

    function cancelEditChannel(channelId) {
      var form = document.getElementById('ch-edit-' + channelId);
      if (form) form.classList.add('hidden');
    }

    async function saveChannelConfig(channelId, channelType, accountId) {
      var name = (document.getElementById('ch-edit-name-' + channelId).value || '').trim();
      var f1 = (document.getElementById('ch-edit-f1-' + channelId).value || '').trim();
      var config = {};
      if (channelType === 'email') {
        config.email = f1;
        var provEl = document.getElementById('ch-edit-prov-' + channelId);
        config.provider = provEl ? provEl.value : 'resend';
      }
      else if (channelType === 'webhook') {
        // A masked token (••••) keeps the stored secret; an empty one clears it (signing modes generate a new one).
        var f2El = document.getElementById('ch-edit-f2-' + channelId);
        config = whConfigFrom('ch-edit-', channelId, f1, f2El ? f2El.value.trim() : '');
      } else { config.integration_key = f1; }
      if (!f1) { showInlineMsg('notif-msg-' + accountId, 'Enter the channel target.', 'error'); return; }
      var body = { name: name, config: config };
      var keepEl = document.getElementById('ch-edit-keep-' + channelId);
      if (keepEl) body.keep_previous_hours = Math.max(0, Math.min(168, parseInt(keepEl.value, 10) || 0));
      try {
        var resp = await fetch('/api/notifications/channels/' + channelId, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        var d = await resp.json();
        if (d.ok) {
          await loadAccountNotifications(accountId);
          showInlineMsg('notif-msg-' + accountId, 'Channel updated.', 'success');
          showWhGenerated(accountId, d);
        } else {
          showInlineMsg('notif-msg-' + accountId, d.error || 'Failed to update channel', 'error');
        }
      } catch (e) {
        showInlineMsg('notif-msg-' + accountId, 'Failed to update channel: ' + e, 'error');
      }
    }

    async function saveNotifSubs(accountId) {
      var boxes = document.querySelectorAll('.notif-sub-' + accountId);
      var byEvent = {};
      boxes.forEach(function(b) {
        var evt = b.getAttribute('data-evt');
        if (!byEvent[evt]) byEvent[evt] = [];
        if (b.checked) byEvent[evt].push(parseInt(b.getAttribute('data-ch'), 10));
      });
      var events = Object.keys(byEvent);
      try {
        for (var i = 0; i < events.length; i++) {
          await fetch('/api/notifications/subscriptions', {
            method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ account_id: accountId, event_type: events[i], channel_ids: byEvent[events[i]], enabled: true })
          });
        }
        showInlineMsg('notif-msg-' + accountId, 'Subscriptions saved.', 'success');
      } catch (e) {
        showInlineMsg('notif-msg-' + accountId, 'Failed to save subscriptions: ' + e, 'error');
      }
    }

    function toggleNotifSubs(accountId) {
      var body = document.getElementById('notif-subs-body-' + accountId);
      var chev = document.getElementById('notif-subs-chev-' + accountId);
      if (!body) return;
      if (body.classList.contains('hidden')) {
        body.classList.remove('hidden');
        if (chev) chev.classList.add('open');
      } else {
        body.classList.add('hidden');
        if (chev) chev.classList.remove('open');
      }
    }

    function showNotifChannelForm(accountId) {
      var f = document.getElementById('notif-form-' + accountId);
      if (f) f.classList.remove('hidden');
    }

    function hideNotifChannelForm(accountId) {
      var f = document.getElementById('notif-form-' + accountId);
      if (f) f.classList.add('hidden');
    }

    function showRirForm(accountId) {
      var f = document.getElementById('rir-form-' + accountId);
      if (f) f.classList.remove('hidden');
    }

    function hideRirForm(accountId) {
      var f = document.getElementById('rir-form-' + accountId);
      if (f) f.classList.add('hidden');
    }

    async function loadAccountRirCredentials(accountId) {
      var el = document.getElementById('acct-rir-' + accountId);
      if (!el) return;
      try {
        var r = await fetch('/api/rir/credentials?account_id=' + encodeURIComponent(accountId));
        var data = await r.json();
        var creds = data.credentials || [];
        var html = '';
        var aid = escAttr(accountId);

        // Header with + Add Key button
        html += '<div class="flex items-center justify-between mb-2">' +
          '<span class="text-xs font-semibold text-cf-gray">Saved Keys</span>' +
          '<button onclick="showRirForm(\\'' + aid + '\\')" class="px-2 py-0.5 text-xs font-semibold rounded border border-cf-border text-cf-gray hover:border-cf-orange hover:text-cf-orange">+ Add Key</button>' +
        '</div>';

        // Show existing credentials
        if (creds.length > 0) {
          html += '<div class="space-y-1 mb-2">';
          creds.forEach(function(c) {
            var credRowId = 'rir-cred-row-' + c.id;
            html += '<div id="' + credRowId + '">';
            // Display row
            html += '<div id="' + credRowId + '-display" class="flex items-center gap-3 px-3 py-2 rounded-lg border border-cf-border text-xs">';
            html += '<span class="font-semibold" style="color:var(--text-strong)">' + escHtml(c.rir.toUpperCase()) + '</span>';
            html += (c.api_key ? secretDisplayHtml(c.api_key, '/api/rir/credentials/' + c.id + '/reveal', 'api_key', 'text-cf-gray') : '<span class="font-mono text-cf-gray"></span>');
            if (c.maintainer) html += '<span class="text-cf-gray">' + escHtml(c.maintainer) + '</span>';
            html += '<button onclick="validateSavedRirCredential(' + c.id + ',\\'' + aid + '\\',\\'' + escAttr(c.rir) + '\\',\\'' + escAttr(c.maintainer || '') + '\\')" class="ml-auto text-blue-400 hover:text-blue-300 text-xs">Validate</button>';
            html += '<button onclick="editRirCredential(' + c.id + ',\\'' + aid + '\\',\\'' + escAttr(c.rir) + '\\',\\'' + escAttr(c.maintainer || '') + '\\')" class="text-blue-400 hover:text-blue-300 text-xs ml-1">Edit</button>';
            html += '<button onclick="deleteRirCredential(' + c.id + ',\\'' + aid + '\\')" class="text-red-400 hover:text-red-300 text-xs ml-1">Delete</button>';
            html += '</div>';
            html += '<div id="rir-cred-validate-result-' + c.id + '" class="flex items-center flex-wrap gap-1 text-xs mt-1 px-2"></div>';
            // Edit row (hidden)
            html += '<div id="' + credRowId + '-edit" class="hidden p-3 rounded-lg border border-cf-orange mt-1" style="background:var(--input-bg)">';
            html += '<div class="flex gap-2 items-end flex-wrap">';
            html += '<div><label class="block text-xs text-cf-gray mb-1">' + escHtml(c.rir.toUpperCase()) + '</label></div>';
            html += '<div><label class="block text-xs text-cf-gray mb-1">API Key</label><div class="secret-wrap"><input id="rir-edit-key-' + c.id + '" type="password" class="px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white w-40" placeholder="New API key (leave blank to keep)">' + secretEyeHtml('') + '</div></div>';
            html += '<div><label class="block text-xs text-cf-gray mb-1">Org ID</label><input id="rir-edit-mnt-' + c.id + '" type="text" value="' + escAttr(c.maintainer || '') + '" class="px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white w-32" placeholder="e.g. DC-403"></div>';
            html += '<button id="rir-edit-validate-' + c.id + '" data-rir="' + escAttr(c.rir) + '" onclick="validateEditRirCredential(' + c.id + ')" class="px-3 py-1.5 border border-blue-500 text-blue-400 text-xs font-medium rounded-lg hover:bg-blue-500 hover:text-white transition">Validate</button>';
            html += '<button onclick="saveEditRirCredential(' + c.id + ',\\'' + aid + '\\',\\'' + escAttr(c.rir) + '\\')" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600">Save</button>';
            html += '<button onclick="cancelEditRirCredential(' + c.id + ')" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange">Cancel</button>';
            html += '</div>';
            html += '<div id="rir-edit-validate-result-' + c.id + '" class="flex items-center flex-wrap gap-1 text-xs mt-1"></div>';
            html += '</div>';
            html += '</div>';
          });
          html += '</div>';
        } else {
          html += '<div class="text-xs text-cf-gray mb-2">No RIR API keys yet.</div>';
        }

        // Add new credential form (hidden by default)
        html += '<div id="rir-form-' + aid + '" class="hidden border border-cf-border rounded-lg p-3 space-y-2">';
        html += '<div class="grid grid-cols-1 md:grid-cols-2 gap-2">';
        html += '<div><label class="block text-xs font-medium text-cf-gray mb-1">RIR</label><select id="acct-rir-sel-' + aid + '" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white"><option value="arin">ARIN</option><option value="ripe">RIPE</option></select></div>';
        html += '<div><label class="block text-xs font-medium text-cf-gray mb-1">API Key</label><div class="secret-wrap"><input id="acct-rir-key-' + aid + '" type="password" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="API key">' + secretEyeHtml('') + '</div></div>';
        html += '<div><label class="block text-xs font-medium text-cf-gray mb-1">Org ID</label><input id="acct-rir-mnt-' + aid + '" type="text" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white" placeholder="e.g. DC-403"></div>';
        html += '</div>';
        html += '<div class="text-[10px] text-cf-gray">Which registrar record(s) receive the Cloudflare validation token is chosen per prefix in the Add Prefix dialog during onboarding.</div>';
        html += '<div class="flex gap-2 items-center">';
        html += '<button onclick="validateRirCredentialInput(\\'' + aid + '\\')" class="px-3 py-1 border border-blue-500 text-blue-400 text-xs font-medium rounded-lg hover:bg-blue-500 hover:text-white transition">Validate</button>';
        html += '<button onclick="saveAccountRirCredential(\\'' + aid + '\\')" class="px-3 py-1 bg-cf-orange text-white text-xs font-semibold rounded-lg hover:opacity-90">Save</button>';
        html += '<button onclick="hideRirForm(\\'' + aid + '\\')" class="px-3 py-1 text-xs text-cf-gray hover:text-white">Cancel</button>';
        html += '</div>';
        html += '<div id="acct-rir-validate-result-' + aid + '" class="flex items-center flex-wrap gap-1 text-xs mt-1"></div>';
        html += '</div>';

        el.innerHTML = html;
      } catch (e) {
        el.innerHTML = '<span class="text-xs text-red-400">Failed to load RIR API keys</span>';
      }
    }

    async function saveAccountRirCredential(accountId) {
      var rir = document.getElementById('acct-rir-sel-' + accountId).value;
      var apiKey = document.getElementById('acct-rir-key-' + accountId).value.trim();
      var maintainer = document.getElementById('acct-rir-mnt-' + accountId).value.trim();
      if (!apiKey) { showInlineMsg('acct-rir-validate-result-' + accountId, 'API key is required.', 'error'); return; }
      var r = await fetch('/api/rir/credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: accountId, rir: rir, api_key: apiKey, maintainer: maintainer })
      });
      var data = await r.json();
      if (data.ok) {
        await loadAccountRirCredentials(accountId);
        showInlineMsg('acct-rir-validate-result-' + accountId, 'API key saved.', 'success');
      } else {
        showInlineMsg('acct-rir-validate-result-' + accountId, data.error || 'Failed to save API key', 'error');
      }
    }

    async function deleteRirCredential(id, accountId) {
      showConfirm({ title: 'Delete RIR API Key', message: 'Delete this RIR API key?', confirmLabel: 'Delete', danger: true, onConfirm: async function() {
        await fetch('/api/rir/credentials/' + id, { method: 'DELETE' });
        await loadAccountRirCredentials(accountId);
        showInlineMsg('acct-rir-validate-result-' + accountId, 'API key deleted.', 'success');
      } });
    }

    function editRirCredential(id, accountId, rir, maintainer) {
      var display = document.getElementById('rir-cred-row-' + id + '-display');
      var edit = document.getElementById('rir-cred-row-' + id + '-edit');
      if (display) display.classList.add('hidden');
      if (edit) edit.classList.remove('hidden');
    }

    function cancelEditRirCredential(id) {
      var display = document.getElementById('rir-cred-row-' + id + '-display');
      var edit = document.getElementById('rir-cred-row-' + id + '-edit');
      if (edit) edit.classList.add('hidden');
      if (display) display.classList.remove('hidden');
    }

    async function saveEditRirCredential(id, accountId, rir) {
      var apiKey = document.getElementById('rir-edit-key-' + id).value.trim();
      var maintainer = document.getElementById('rir-edit-mnt-' + id).value.trim();
      var body = { maintainer: maintainer };
      if (apiKey) body.api_key = apiKey;
      var r = await fetch('/api/rir/credentials/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      var data = await r.json();
      if (data.ok) {
        await loadAccountRirCredentials(accountId);
        showInlineMsg('acct-rir-validate-result-' + accountId, 'API key updated.', 'success');
      } else {
        showInlineMsg('rir-edit-validate-result-' + id, data.error || 'Failed to update API key', 'error');
      }
    }

    // Render a RIR validation result as badge pills (matches the CF token style).
    function renderRirValidationBadges(el, data) {
      if (!el) return;
      if (data.valid) {
        var html = '<span class="badge-valid">&#10003; Valid</span>';
        if (data.orgName) html += '<span class="badge-unknown">' + escHtml(data.orgName) + '</span>';
        if (data.adminC) html += '<span class="badge-unknown">Admin: ' + escHtml(data.adminC) + '</span>';
        if (data.techC) html += '<span class="badge-unknown">Tech: ' + escHtml(data.techC) + '</span>';
        if (data.apiKeyValid === true) html += '<span class="badge-valid">API key OK</span>';
        else if (data.apiKeyValid === false) html += '<span class="badge-invalid">API key rejected</span>';
        el.innerHTML = html;
      } else {
        el.innerHTML = '<span class="badge-invalid">&#10007; ' + escHtml(data.error || 'Validation failed') + '</span>';
      }
    }

    async function validateRirCredentialInput(accountId) {
      var rir = document.getElementById('acct-rir-sel-' + accountId).value;
      var apiKey = document.getElementById('acct-rir-key-' + accountId).value.trim();
      var maintainer = document.getElementById('acct-rir-mnt-' + accountId).value.trim();
      var resultEl = document.getElementById('acct-rir-validate-result-' + accountId);
      if (!resultEl) return;
      if (!maintainer && rir === 'arin') { resultEl.innerHTML = '<span class="text-red-400">Org ID is required for ARIN.</span>'; return; }
      if (!maintainer && rir === 'ripe') { resultEl.innerHTML = '<span class="text-red-400">Maintainer is required for RIPE.</span>'; return; }
      resultEl.innerHTML = '<span class="animate-pulse text-cf-gray">Validating...</span>';
      try {
        var body = { rir: rir, maintainer: maintainer };
        if (apiKey) body.api_key = apiKey;
        var r = await fetch('/api/rir/credentials/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        var data = await r.json();
        renderRirValidationBadges(resultEl, data);
      } catch (e) {
        resultEl.innerHTML = '<span class="badge-invalid">Validation request failed: ' + escHtml(String(e)) + '</span>';
      }
    }

    async function validateEditRirCredential(id) {
      var apiKey = document.getElementById('rir-edit-key-' + id).value.trim();
      var maintainer = document.getElementById('rir-edit-mnt-' + id).value.trim();
      var rir = document.getElementById('rir-edit-validate-' + id).getAttribute('data-rir');
      var resultEl = document.getElementById('rir-edit-validate-result-' + id);
      if (!resultEl) return;
      resultEl.innerHTML = '<span class="animate-pulse text-cf-gray">Validating...</span>';
      try {
        var body = { rir: rir, maintainer: maintainer };
        if (apiKey) body.api_key = apiKey;
        var r = await fetch('/api/rir/credentials/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        var data = await r.json();
        renderRirValidationBadges(resultEl, data);
      } catch (e) {
        resultEl.innerHTML = '<span class="badge-invalid">Validation request failed</span>';
      }
    }

    async function validateSavedRirCredential(id, accountId, rir, maintainer) {
      var resultEl = document.getElementById('rir-cred-validate-result-' + id);
      if (!resultEl) return;
      resultEl.innerHTML = '<span class="animate-pulse text-cf-gray">Validating...</span>';
      try {
        var r = await fetch('/api/rir/credentials/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rir: rir, account_id: accountId, maintainer: maintainer })
        });
        var data = await r.json();
        renderRirValidationBadges(resultEl, data);
      } catch (e) {
        resultEl.innerHTML = '<span class="badge-invalid">Validation request failed</span>';
      }
    }

    async function testNewAccountToken() {
      var token = document.getElementById('set-api-token').value.trim();
      var accountId = document.getElementById('set-account-id').value.trim();
      if (!token || !accountId) { showInlineMsg('set-account-msg', 'Account ID and API Token are required.', 'error'); return; }
      clearInlineMsg('set-account-msg');
      var el = document.getElementById('test-token-result');
      el.innerHTML = '<div class="spinner" style="width:12px;height:12px"></div>';
      try {
        var resp = await fetch('/api/test-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account_id: accountId, api_token: token })
        });
        var data = await resp.json();
        if (data.results) {
          el.innerHTML = data.results.map(renderTokenBadge).join('') + entitlementsLineHtml(data.entitlements);
        }
      } catch (e) {
        el.innerHTML = '<span class="badge-invalid">Error</span>';
      }
    }

    // Render one token-permission probe as a badge. Status is ok | fail |
    // unknown (unknown = could not determine, e.g. no resource to probe or an
    // ambiguous response from a write probe). The detail becomes a tooltip.
    function renderTokenBadge(r) {
      var cls = r.status === 'ok' ? 'badge-valid' : (r.status === 'unknown' ? 'badge-unknown' : 'badge-invalid');
      var icon = r.status === 'ok' ? '&#10003;' : (r.status === 'unknown' ? '?' : '&#10007;');
      var title = r.detail ? ' title="' + escAttr(r.detail) + '"' : '';
      return '<span class="' + cls + ' mr-1"' + title + '>' + icon + ' ' + escHtml(r.permission) + '</span>';
    }

    // Render a short line listing the account's entitled bindable services,
    // derived from its subscriptions. Returns '' when the signal is unknown.
    function entitlementsLineHtml(ent) {
      if (!ent || !ent.available) return '';
      var names = [];
      if (ent.magic_transit) names.push('Magic Transit');
      if (ent.spectrum) names.push('Spectrum');
      if (ent.cdn) names.push('CDN');
      var text = names.length ? names.join(', ') : 'None detected';
      return '<div class="text-[10px] text-cf-gray mt-1.5">Entitled services: <span style="color:var(--text-strong)">' + escHtml(text) + '</span></div>';
    }

    async function testSavedAccountToken(accountId) {
      var el = document.getElementById('acct-token-test-result-' + accountId);
      if (!el) return;
      el.innerHTML = '<div class="spinner" style="width:12px;height:12px"></div>';
      try {
        var resp = await fetch('/api/test-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account_id: accountId })
        });
        var data = await resp.json();
        if (data.results) {
          el.innerHTML = data.results.map(renderTokenBadge).join('') + entitlementsLineHtml(data.entitlements);
        } else {
          el.innerHTML = '<span class="badge-invalid">' + escHtml(data.error || 'Test failed') + '</span>';
        }
      } catch (e) {
        el.innerHTML = '<span class="badge-invalid">Error</span>';
      }
    }

    async function saveAccount() {
      var label = document.getElementById('set-label').value.trim();
      var accountId = document.getElementById('set-account-id').value.trim();
      var apiToken = document.getElementById('set-api-token').value.trim();
      var rateLimit = parseInt(document.getElementById('set-rate-limit').value, 10) || 1200;
      var retention = parseInt(document.getElementById('set-retention').value, 10) || 180;
      if (!accountId) { showInlineMsg('set-account-msg', 'Account ID is required.', 'error'); return; }
      try {
        await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account_label: label, account_id: accountId, api_token: apiToken || undefined, api_rate_limit_5min: rateLimit, activity_retention_days: retention })
        });
        await loadAccounts();
        hideAccountForm();
      } catch (e) {
        showInlineMsg('set-account-msg', 'Failed to save account: ' + e, 'error');
      }
    }

    async function deleteAccount(id) {
      showConfirm({ title: 'Delete Account', message: 'Delete this account and all its tokens?', confirmLabel: 'Delete', danger: true, onConfirm: async function() {
        await fetch('/api/settings/' + id, { method: 'DELETE' });
        await loadAccounts();
      } });
    }

    async function setDefault(id) {
      await fetch('/api/settings/' + id + '/default', { method: 'PUT' });
      loadAccounts();
    }

    function onAccountChange() {
      activeAccountId = document.getElementById('filter-account').value;
      loadPrefixes();
    }

    function setActivityLogAccount(value) {
      activityAccountId = value;
      loadActivityLog();
    }

    function setNotifQueueAccount(value) {
      notifAccountId = value;
      notifQueueLoaded = false;
      loadNotifQueue();
    }

    function onAddPrefixAccountChange(value) {
      addPrefixAccountId = value;
      addPrefixLoaDocumentId = null;
      addPrefixValidationResult = null;
      var file = document.getElementById('add-prefix-loa-file');
      if (file) file.value = '';
      var status = document.getElementById('add-prefix-loa-status');
      if (status) status.innerHTML = '';
    }

    // ─── Prefixes ─────────────────────────────────────────────────
    function combinePrefixStats(statsList) {
      if (!statsList.length) return null;
      var result = { parent: {}, bgp: {}, irr: {}, rpki: {} };
      ['parent', 'bgp', 'irr', 'rpki'].forEach(function(section) {
        statsList.forEach(function(stats) {
          Object.keys((stats && stats[section]) || {}).forEach(function(key) {
            if (typeof stats[section][key] === 'number') result[section][key] = (result[section][key] || 0) + stats[section][key];
          });
        });
      });
      // Combine BYOIP entitlement across accounts: available only if every
      // in-scope account reported it; current = sum of counts; allowed is false
      // if any account is not allowed, null if any is unknown, else true; max is
      // the sum of per-account maxes, or null if any account's max is unknown.
      var ents = statsList.map(function(s) { return s && s.byoip_entitlement; }).filter(Boolean);
      if (ents.length === statsList.length && ents.length > 0) {
        var available = ents.every(function(e) { return e.available; });
        var allowed = ents.some(function(e) { return e.allowed === false; }) ? false
          : (ents.some(function(e) { return e.allowed == null; }) ? null : true);
        var maxNull = ents.some(function(e) { return e.max == null; });
        var max = maxNull ? null : ents.reduce(function(sum, e) { return sum + e.max; }, 0);
        var current = ents.reduce(function(sum, e) { return sum + (typeof e.current === 'number' ? e.current : 0); }, 0);
        result.byoip_entitlement = { available: available, allowed: allowed, max: max, current: current };
      }
      return result;
    }

    async function loadPrefixes() {
      if (!activeAccountId) return;
      var loadGeneration = ++prefixLoadGeneration;
      currentPage = 1;
      var tbody = document.getElementById('prefix-table-body');
      tbody.innerHTML = '<tr><td colspan="' + (activeAccountId === 'all' ? '11' : '10') + '" class="px-4 py-12 text-center text-cf-gray"><div class="spinner"></div><span class="ml-2">Loading prefixes...</span></td></tr>';
      expandedRows = {};
      childData = {};
      selectedPrefixes.clear();
      updateBulkBar();
      var selectAllCb = document.getElementById('select-all-checkbox');
      if (selectAllCb) { selectAllCb.checked = false; selectAllCb.indeterminate = false; }
      var accountIds = activeAccountId === 'all' ? savedAccounts.map(function(a) { return a.account_id; }) : [activeAccountId];
      var loadErrors = [];
      var accountResults = await Promise.all(accountIds.map(async function(accountId) {
        var label = accountLabel(accountId);
        var responses = await Promise.all([
          fetch('/api/prefixes?account_id=' + encodeURIComponent(accountId)).catch(function(e) { return { _fetchError: e }; }),
          fetch('/api/prefixes/stats?account_id=' + encodeURIComponent(accountId)).catch(function(e) { return { _fetchError: e }; })
        ]);
        var prefixes = [];
        var stats = null;
        var prefixResp = responses[0];
        if (prefixResp._fetchError) {
          loadErrors.push({ account_id: accountId, label: label, error: 'Prefixes: ' + String(prefixResp._fetchError.message || prefixResp._fetchError) });
        } else {
          try {
            var data = await prefixResp.json();
            if (!prefixResp.ok || data.error) throw new Error(data.error || 'Failed to load prefixes');
            prefixes = data.prefixes || [];
          } catch (e) {
            loadErrors.push({ account_id: accountId, label: label, error: 'Prefixes: ' + String(e && e.message || e) });
          }
        }
        var statsResp = responses[1];
        if (statsResp._fetchError) {
          loadErrors.push({ account_id: accountId, label: label, error: 'Account stats: ' + String(statsResp._fetchError.message || statsResp._fetchError) });
        } else {
          try {
            var statsData = await statsResp.json();
            if (!statsResp.ok || statsData.error || !statsData.stats) throw new Error(statsData.error || 'Failed to load account stats');
            stats = statsData.stats;
            if (stats.byoip_entitlement) byoipEntitlementByAccount[accountId] = stats.byoip_entitlement;
          } catch (e) {
            loadErrors.push({ account_id: accountId, label: label, error: 'Account stats: ' + String(e && e.message || e) });
          }
        }
        prefixes.forEach(function(p) {
          p._account_id = accountId;
          p._account_label = label;
          var pp = stats && stats.per_prefix && stats.per_prefix[p.id];
          if (pp) {
            p._has_advertised_child = pp.has_advertised_child;
            p._has_withdrawn_child = pp.has_withdrawn_child;
          }
        });
        return { prefixes: prefixes, stats: stats };
      }));
      if (loadGeneration !== prefixLoadGeneration) return;
      prefixLoadErrors = loadErrors;
      allPrefixes = accountResults.reduce(function(list, result) { return list.concat(result.prefixes); }, []);
      var allStatsLoaded = accountResults.length === accountIds.length && accountResults.every(function(r) { return !!r.stats; });
      prefixStats = allStatsLoaded ? combinePrefixStats(accountResults.map(function(r) { return r.stats; })) : null;
      var combined = activeAccountId === 'all';
      var accountHeading = document.getElementById('prefix-account-heading');
      if (accountHeading) accountHeading.classList.toggle('hidden', !combined);
      if (prefixLoadErrors.length) {
        showInlineMsg('prefix-msg', prefixLoadErrors.map(function(e) { return e.label + ': ' + e.error; }).join('; '), 'error');
      } else {
        clearInlineMsg('prefix-msg');
      }
      updateStats();
      updateTagFilter();
      applyFilters();
      refreshAddressMapEligibility();
    }

    function updateStats() {
      var total = allPrefixes.length;
      var ipv6Count = allPrefixes.filter(function(p) { return p.cidr && p.cidr.indexOf(':') !== -1; }).length;
      var ipv4Count = total - ipv6Count;
      var famEl = document.getElementById('stat-family');
      if (famEl) {
        famEl.innerHTML = '<span class="text-blue-400">' + ipv4Count + '</span> / <span class="text-purple-400">' + ipv6Count + '</span>';
      }
      var famSub = document.getElementById('stat-family-sub');
      if (famSub) famSub.textContent = 'IPv4 / IPv6';
      var advertisedForCap = 0;
      if (prefixStats) {
        var s = prefixStats;
        advertisedForCap = s.bgp.advertised;
        document.getElementById('stat-total').textContent = s.parent.total + s.bgp.total;
        var totalSub = s.parent.total + ' Parent / ' + s.bgp.total + ' Child';
        if (s.parent.pending > 0) totalSub += ' / ' + s.parent.pending + ' Pending';
        document.getElementById('stat-total-sub').textContent = totalSub;
        document.getElementById('stat-advertised').textContent = s.parent.advertised + s.bgp.advertised;
        var advSub = s.parent.advertised + ' Parent / ' + s.bgp.advertised + ' Child';
        if (s.parent.partial > 0) advSub += ' / ' + s.parent.partial + ' Partial';
        document.getElementById('stat-advertised-sub').textContent = advSub;
        document.getElementById('stat-withdrawn').textContent = s.parent.withdrawn + s.bgp.withdrawn;
        document.getElementById('stat-withdrawn-sub').textContent = s.parent.withdrawn + ' Parent / ' + s.bgp.withdrawn + ' Child';
        document.getElementById('stat-locked').textContent = s.parent.locked;
        document.getElementById('stat-locked-sub').textContent = 'Parent only';
        document.getElementById('stat-irr').textContent = s.irr.valid;
        document.getElementById('stat-irr-sub').textContent = s.irr.valid + ' Valid / ' + s.irr.invalid + ' Issues';
        document.getElementById('stat-irr').className = 'text-xl font-bold ' + (s.irr.invalid > 0 ? 'text-yellow-400' : 'text-green-400');
        document.getElementById('stat-rpki').textContent = s.rpki.valid;
        document.getElementById('stat-rpki-sub').textContent = s.rpki.valid + ' Valid / ' + s.rpki.invalid + ' Issues';
        document.getElementById('stat-rpki').className = 'text-xl font-bold ' + (s.rpki.invalid > 0 ? 'text-yellow-400' : 'text-green-400');
      } else {
        var advertised = allPrefixes.filter(function(p) { return p._has_advertised_child === true; }).length;
        advertisedForCap = advertised;
        var withdrawn = allPrefixes.filter(function(p) { return p._has_withdrawn_child === true && p._has_advertised_child !== true; }).length;
        var locked = allPrefixes.filter(function(p) { return p.on_demand_locked === true; }).length;
        var pendingCount = allPrefixes.filter(function(p) { return p.approved === 'P'; }).length;
        document.getElementById('stat-total').textContent = total;
        document.getElementById('stat-total-sub').textContent = pendingCount > 0 ? pendingCount + ' Pending Approval' : '';
        document.getElementById('stat-advertised').textContent = advertised;
        document.getElementById('stat-advertised-sub').textContent = '';
        document.getElementById('stat-withdrawn').textContent = withdrawn;
        document.getElementById('stat-withdrawn-sub').textContent = '';
        document.getElementById('stat-locked').textContent = locked;
        document.getElementById('stat-locked-sub').textContent = '';
        var irrValid = allPrefixes.filter(function(p) { return (p.irr_validation_state || '').toLowerCase() === 'valid'; }).length;
        var irrInvalid = allPrefixes.filter(function(p) { var s = (p.irr_validation_state || '').toLowerCase(); return s === 'invalid' || s === 'mismatch_asn' || s === 'missing'; }).length;
        document.getElementById('stat-irr').textContent = irrValid;
        document.getElementById('stat-irr-sub').textContent = irrValid + ' Valid / ' + irrInvalid + ' Issues';
        document.getElementById('stat-irr').className = 'text-xl font-bold ' + (irrInvalid > 0 ? 'text-yellow-400' : 'text-green-400');
        var rpkiValid = allPrefixes.filter(function(p) { return (p.rpki_validation_state || '').toLowerCase() === 'valid'; }).length;
        var rpkiInvalid = allPrefixes.filter(function(p) { var s = (p.rpki_validation_state || '').toLowerCase(); return s === 'invalid' || s === 'mismatch_asn' || s === 'missing'; }).length;
        document.getElementById('stat-rpki').textContent = rpkiValid;
        document.getElementById('stat-rpki-sub').textContent = rpkiValid + ' Valid / ' + rpkiInvalid + ' Issues';
        document.getElementById('stat-rpki').className = 'text-xl font-bold ' + (rpkiInvalid > 0 ? 'text-yellow-400' : 'text-green-400');
      }
      updateCapCard(advertisedForCap);
      updateByoipCard();
      document.getElementById('stats-row').classList.toggle('hidden', total === 0);
    }

    // BYOIP entitlement card: onboarded prefixes vs the account's entitled max
    // (addressing.byoip_prefixes), gated by addressing.byoip_allowed. Hidden when
    // the entitlement is unavailable (e.g. token lacks Account Read) so an
    // unknown signal is never shown as a limit. Color mirrors updateCapCard.
    function updateByoipCard() {
      var card = document.getElementById('stat-byoip-card');
      var el = document.getElementById('stat-byoip');
      var sub = document.getElementById('stat-byoip-sub');
      if (!card || !el) return;
      var ent = prefixStats && prefixStats.byoip_entitlement;
      if (!ent || !ent.available) { card.classList.add('hidden'); return; }
      card.classList.remove('hidden');
      if (ent.allowed === false) {
        el.textContent = 'Not allowed';
        el.className = 'text-xl font-bold text-red-400';
        if (sub) sub.textContent = 'BYOIP not entitled';
        return;
      }
      if (ent.max == null) {
        el.textContent = String(ent.current);
        el.className = 'text-xl font-bold text-green-400';
        if (sub) sub.textContent = 'Onboarded (no limit)';
        return;
      }
      el.textContent = ent.current + ' / ' + ent.max;
      var color = 'text-green-400';
      if (ent.max > 0 && ent.current >= ent.max) color = 'text-red-400';
      else if (ent.max > 0 && ent.current >= Math.ceil(ent.max * 0.8)) color = 'text-yellow-400';
      el.className = 'text-xl font-bold ' + color;
      if (sub) {
        var pctUsed = ent.max > 0 ? Math.round((ent.current / ent.max) * 100) : 0;
        sub.textContent = pctUsed + '% of entitlement';
      }
    }

    // Advertised-prefix cap card. The cap is per-account; in the aggregate view
    // we sum the per-account limits (and their threshold counts) for the accounts
    // currently in scope. Color: green (< threshold), yellow (>= threshold), red
    // (>= cap). Advertisements over the cap fail at Cloudflare.
    function updateCapCard(advertisedCount) {
      var el = document.getElementById('stat-cap');
      var sub = document.getElementById('stat-cap-sub');
      if (!el) return;
      var accountsInView = activeAccountId === 'all'
        ? savedAccounts
        : savedAccounts.filter(function(a) { return a.account_id === activeAccountId; });
      var capTotal = 0;
      var thresholdCount = 0;
      accountsInView.forEach(function(a) {
        var limit = (a.prefix_advertise_limit && a.prefix_advertise_limit > 0) ? a.prefix_advertise_limit : 100;
        var pct = (a.prefix_advertise_threshold_pct && a.prefix_advertise_threshold_pct > 0) ? a.prefix_advertise_threshold_pct : 80;
        capTotal += limit;
        thresholdCount += Math.ceil((limit * pct) / 100);
      });
      el.textContent = advertisedCount + ' / ' + capTotal;
      var color = 'text-green-400';
      if (capTotal > 0 && advertisedCount >= capTotal) color = 'text-red-400';
      else if (advertisedCount >= thresholdCount) color = 'text-yellow-400';
      el.className = 'text-xl font-bold ' + color;
      if (sub) {
        var pctUsed = capTotal > 0 ? Math.round((advertisedCount / capTotal) * 100) : 0;
        sub.textContent = pctUsed + '% of cap';
      }
    }

    function extractTagsRaw(desc) {
      if (!desc) return [];
      var matches = desc.match(/(?:^|\\s)#([a-zA-Z0-9_-]+)/g);
      if (!matches) return [];
      return matches.map(function(m) { return m.trim().slice(1); });
    }

    function updateTagFilter() {
      var sel = document.getElementById('filter-tag');
      if (!sel) return;
      var currentVal = sel.value;
      var tagDisplay = {};
      allPrefixes.forEach(function(p) {
        var raw = extractTagsRaw(p.description);
        raw.forEach(function(t) {
          var key = t.toLowerCase();
          if (!tagDisplay[key]) tagDisplay[key] = t;
        });
      });
      var keys = Object.keys(tagDisplay).sort();
      var html = '<option value="all">All</option>';
      keys.forEach(function(k) {
        html += '<option value="' + escAttr(k) + '">#' + escHtml(tagDisplay[k]) + '</option>';
      });
      sel.innerHTML = html;
      if (currentVal && tagDisplay[currentVal]) {
        sel.value = currentVal;
      }
    }

    function applyFilters() {
      currentPage = 1;
      var statusFilter = document.getElementById('filter-status').value;
      var prefixFilter = document.getElementById('filter-prefix').value.trim().toLowerCase();
      var asnFilter = document.getElementById('filter-asn').value.trim();
      var tagFilter = document.getElementById('filter-tag').value;
      var familyFilter = document.getElementById('filter-family').value;

      filteredPrefixes = allPrefixes.filter(function(p) {
        if (activeAccountId !== 'all' && p._account_id !== activeAccountId) return false;
        if (statusFilter === 'pending' && p.approved !== 'P') return false;
        if (statusFilter === 'advertised' && !p._has_advertised_child) return false;
        if (statusFilter === 'withdrawn' && !p._has_withdrawn_child) return false;
        if (statusFilter === 'locked' && !p.on_demand_locked) return false;
        if (statusFilter === 'unlocked' && p.on_demand_locked) return false;
        if (prefixFilter && (!p.cidr || p.cidr.toLowerCase().indexOf(prefixFilter) === -1)) return false;
        if (asnFilter && p.asn !== null && String(p.asn).indexOf(asnFilter) === -1) return false;
        if (asnFilter && p.asn === null) return false;
        if (tagFilter !== 'all' && extractTags(p.description).indexOf(tagFilter) === -1) return false;
        var isV6 = p.cidr && p.cidr.indexOf(':') !== -1;
        if (familyFilter === 'ipv4' && isV6) return false;
        if (familyFilter === 'ipv6' && !isV6) return false;
        return true;
      });

      renderPrefixTable();
    }

    function toggleHideBindings(on) {
      hideBindings = on;
      localStorage.setItem('hideBindings', on ? '1' : '0');
      renderPrefixTable();
    }

    function resetFilters() {
      document.getElementById('filter-status').value = 'all';
      document.getElementById('filter-prefix').value = '';
      document.getElementById('filter-family').value = 'all';
      document.getElementById('filter-asn').value = '';
      document.getElementById('filter-tag').value = 'all';
      hideBindings = false;
      localStorage.setItem('hideBindings', '0');
      var hideBindingsEl = document.getElementById('filter-hide-bindings');
      if (hideBindingsEl) hideBindingsEl.checked = false;
      applyFilters();
    }

    function renderPrefixTable() {
      var tbody = document.getElementById('prefix-table-body');
      if (filteredPrefixes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="' + (activeAccountId === 'all' ? '11' : '10') + '" class="px-4 py-8 text-center text-cf-gray">No prefixes match the current filters</td></tr>';
        renderPaginationControls();
        return;
      }

      var totalPages = Math.ceil(filteredPrefixes.length / pageSize);
      if (currentPage > totalPages) currentPage = totalPages;
      if (currentPage < 1) currentPage = 1;

      var startIdx = (currentPage - 1) * pageSize;
      var endIdx = Math.min(startIdx + pageSize, filteredPrefixes.length);
      var pageItems = filteredPrefixes.slice(startIdx, endIdx);

      var html = '';
      for (var i = 0; i < pageItems.length; i++) {
        var p = pageItems[i];
        var rowKey = prefixKey(p._account_id, p.id);
        var isExpanded = expandedRows[rowKey] || false;
        html += renderPrefixRow(p, isExpanded);
        if (isExpanded && childData[rowKey]) {
          html += renderChildRows(p, childData[rowKey]);
        }
      }
      tbody.innerHTML = html;
      renderPaginationControls();
    }

    function renderPaginationControls() {
      var container = document.getElementById('pagination-controls');
      if (!container) return;
      if (filteredPrefixes.length <= pageSize) {
        container.classList.add('hidden');
        return;
      }
      container.classList.remove('hidden');
      var totalPages = Math.ceil(filteredPrefixes.length / pageSize);
      var startIdx = (currentPage - 1) * pageSize + 1;
      var endIdx = Math.min(currentPage * pageSize, filteredPrefixes.length);

      var html = '<span class="text-xs text-cf-gray">Showing ' + startIdx + '–' + endIdx + ' of ' + filteredPrefixes.length + ' prefixes</span>';
      html += '<div class="flex items-center gap-1">';

      // Previous button
      html += '<button onclick="goToPage(' + (currentPage - 1) + ')"' + (currentPage === 1 ? ' disabled' : '') + ' class="px-2 py-1 text-xs rounded border border-cf-border ' + (currentPage === 1 ? 'text-cf-gray opacity-40 cursor-not-allowed' : 'text-white hover:border-cf-orange hover:text-cf-orange') + ' transition">' +
        '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/></svg></button>';

      // Page numbers with ellipsis
      var pages = [];
      if (totalPages <= 7) {
        for (var i = 1; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        if (currentPage > 3) pages.push('...');
        var rangeStart = Math.max(2, currentPage - 1);
        var rangeEnd = Math.min(totalPages - 1, currentPage + 1);
        for (var i = rangeStart; i <= rangeEnd; i++) pages.push(i);
        if (currentPage < totalPages - 2) pages.push('...');
        pages.push(totalPages);
      }

      for (var i = 0; i < pages.length; i++) {
        var pg = pages[i];
        if (pg === '...') {
          html += '<span class="px-1 text-xs text-cf-gray">…</span>';
        } else if (pg === currentPage) {
          html += '<button class="w-7 h-7 text-xs rounded bg-cf-orange text-white font-medium">' + pg + '</button>';
        } else {
          html += '<button onclick="goToPage(' + pg + ')" class="w-7 h-7 text-xs rounded border border-cf-border text-cf-gray hover:border-cf-orange hover:text-cf-orange transition">' + pg + '</button>';
        }
      }

      // Next button
      html += '<button onclick="goToPage(' + (currentPage + 1) + ')"' + (currentPage === totalPages ? ' disabled' : '') + ' class="px-2 py-1 text-xs rounded border border-cf-border ' + (currentPage === totalPages ? 'text-cf-gray opacity-40 cursor-not-allowed' : 'text-white hover:border-cf-orange hover:text-cf-orange') + ' transition">' +
        '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg></button>';

      html += '</div>';
      container.innerHTML = html;
    }

    function goToPage(page) {
      var totalPages = Math.ceil(filteredPrefixes.length / pageSize);
      if (page < 1 || page > totalPages) return;
      currentPage = page;
      renderPrefixTable();
      var panel = document.getElementById('prefix-table-body');
      if (panel) {
        var el = panel.closest('.panel');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    // Check if a prefix has delegations (only known after first expansion)
    function hasDelegations(rowKey) {
      var cd = childData[rowKey];
      return cd && cd.delegations && cd.delegations.length > 0;
    }

    // Check if a BGP child prefix has a matching delegation
    function bgpHasDelegation(rowKey, bgpCidr) {
      var cd = childData[rowKey];
      if (!cd || !cd.delegations || cd.delegations.length === 0) return false;
      var bgpParsed = parseCIDR(bgpCidr);
      if (!bgpParsed) return false;
      for (var i = 0; i < cd.delegations.length; i++) {
        var delParsed = parseCIDR(cd.delegations[i].cidr);
        if (!delParsed) continue;
        if (cidrOverlaps(bgpParsed, delParsed)) return true;
      }
      return false;
    }

    // Check if the parent prefix's address space is fully covered by child BGP sub-prefixes
    function isChildPrefixSpaceFull(rowKey, parentCidr) {
      var cd = childData[rowKey];
      if (!cd || !cd.bgp_prefixes || cd.bgp_prefixes.length === 0) return false;
      var parentParsed = parseCIDR(parentCidr);
      if (!parentParsed) return false;
      var totalBits = parentParsed.v6 ? 128 : 32;
      var parentSize = BigInt(1) << BigInt(totalBits - parentParsed.maskLen);
      var usedSize = BigInt(0);
      for (var i = 0; i < cd.bgp_prefixes.length; i++) {
        var bp = parseCIDR(cd.bgp_prefixes[i].cidr);
        if (bp && bp.maskLen > parentParsed.maskLen) {
          usedSize += BigInt(1) << BigInt(totalBits - bp.maskLen);
        }
      }
      return usedSize >= parentSize;
    }

    // Whether the parent prefix has a default edge service binding (a binding
    // covering its full CIDR). Cloudflare rejects BGP child-prefix creation
    // with "incomplete_bgp_deployment" until this binding exists. Returns true
    // / false when child data is loaded, or null when it hasn't been fetched
    // yet (status unknown — the row has not been expanded).
    function hasDefaultBinding(rowKey, parentCidr) {
      var cd = childData[rowKey];
      if (!cd || cd.loading || cd.error) return null;
      var bindings = cd.bindings || [];
      for (var i = 0; i < bindings.length; i++) {
        if (cidrEquals(bindings[i].cidr, parentCidr)) return true;
      }
      return false;
    }

    function renderPrefixRow(p, isExpanded) {
      var rowKey = prefixKey(p._account_id, p.id);
      var keyAttr = escAttr(rowKey);
      var accountArg = escAttr(p._account_id);
      var chevClass = isExpanded ? 'chevron open' : 'chevron';
      var lockIcon = p.on_demand_locked ? '<span class="info-tip" tabindex="0" style="cursor:help"><svg class="w-3.5 h-3.5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd"/></svg><span class="info-bubble" style="width:220px">This prefix is locked. The advertisement state cannot be modified. To unlock, contact your Cloudflare account team.</span></span>' : '';
      var delegationIcon = hasDelegations(rowKey) ? '<span class="info-tip" tabindex="0" style="cursor:help"><svg class="w-3.5 h-3.5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg><span class="info-bubble" style="width:220px">This prefix has ' + childData[rowKey].delegations.length + ' delegation(s) to other accounts.</span></span>' : '';
      var statusBadge = statusBadgeHtml(p);
      var irrBadge = validationBadge(p.irr_validation_state, 'irr');
      var rpkiBadge = validationBadge(p.rpki_validation_state, 'rpki', p.cidr, p._account_id);
      var isChecked = selectedPrefixes.has(rowKey);
      var canBulkToggle = canToggleAdvertisement(p);
      var accountCell = activeAccountId === 'all' ? '<td class="px-3 py-2.5">' + accountBadge(p._account_id, p._account_label) + '</td>' : '';

      // Parent-level toggle button — shown only for active on-demand prefixes.
      // Locked prefixes still render the toggle (disabled) so the lock reason is visible,
      // but pending/unknown (inactive) prefixes get no toggle at all.
      // Parent advertisement status is derived from BGP sub-prefixes (the
      // parent-level advertised field is deprecated). The toggle acts on all
      // BGP routes under the prefix; a partial prefix is treated as advertised.
      var parentToggleHtml = '';
      var advStatus = parentAdvStatus(p);
      if (p.on_demand_enabled && (advStatus === 'advertised' || advStatus === 'withdrawn' || advStatus === 'partial')) {
        var isAdv = advStatus === 'advertised' || advStatus === 'partial';
        var newState = isAdv ? 'false' : 'true';
        var toggleTip = p.on_demand_locked
          ? 'This prefix is locked and cannot be advertised. Contact your Cloudflare account team to unlock.'
          : advStatus === 'partial'
            ? 'Partially advertised. Click to withdraw all BGP routes under this prefix.'
            : isAdv
              ? 'Currently advertised. Click to withdraw this prefix and stop announcing it via BGP to the Internet.'
              : 'Currently withdrawn. Click to advertise this prefix and begin announcing it via BGP to the Internet.';
        parentToggleHtml = '<span class="validation-hover" onclick="event.stopPropagation()"><button class="toggle-btn' + (isAdv ? ' active' : '') + '"' +
          (p.on_demand_locked ? ' disabled' : ' onclick="event.stopPropagation();confirmParentToggle(\\'' + keyAttr + '\\',' + newState + ',\\'' + escAttr(p.cidr) + '\\')"') +
          '><span class="toggle-knob"></span></button><span class="validation-tip">' + toggleTip + '</span></span>';
      }

      // Description with inline edit
      var descHtml = '<span id="desc-display-' + keyAttr + '">' +
        '<span class="desc-text">' + renderDescriptionWithTags(p.description) + '</span>' +
        '<button onclick="event.stopPropagation();startEditDescription(\\'' + keyAttr + '\\',\\'' + escAttr(p.description || '') + '\\')" class="text-cf-gray hover:text-cf-orange ml-1 inline-flex align-middle" title="Edit description"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg></button>' +
        '</span>' +
        '<span id="desc-edit-' + keyAttr + '" class="hidden">' +
          '<input type="text" value="' + escAttr(p.description || '') + '" placeholder="e.g. My prefix #production #us-east" class="px-1.5 py-0.5 rounded border border-cf-border bg-cf-dark text-xs text-white focus:border-cf-orange focus:outline-none w-40" onclick="event.stopPropagation()" onkeydown="if(event.key===\\'Enter\\'){event.stopPropagation();saveDescription(\\'' + keyAttr + '\\',this.value)}else if(event.key===\\'Escape\\'){cancelEditDescription(\\'' + keyAttr + '\\')}" onblur="saveDescription(\\'' + keyAttr + '\\',this.value)">' +
          '<span id="desc-spinner-' + keyAttr + '" class="hidden ml-1"><span class="spinner" style="width:12px;height:12px"></span></span>' +
        '</span>';

      return '<tr class="prefix-row border-b border-cf-border" onclick="toggleRow(\\'' + keyAttr + '\\')">' +
        '<td class="px-2 py-2.5" onclick="event.stopPropagation()"><input type="checkbox" class="prefix-checkbox" value="' + keyAttr + '" ' + (isChecked && canBulkToggle ? 'checked' : '') + (canBulkToggle ? '' : ' disabled title="Cannot advertise/withdraw: ' + escAttr(toggleDisabledReason(p)) + '"') + ' onchange="updateBulkSelection()" style="cursor:' + (canBulkToggle ? 'pointer' : 'not-allowed') + ';accent-color:#F6821F' + (canBulkToggle ? '' : ';opacity:0.4') + '"></td>' +
        '<td class="px-3 py-2.5"><span class="' + chevClass + '" style="font-size:16px">&#9656;</span></td>' +
        '<td class="px-2 py-2.5">' + lockIcon + delegationIcon + '</td>' +
        accountCell +
        '<td class="px-3 py-2.5 font-mono font-medium" style="color:var(--text-strong)"><span class="cidr-hover" onmouseenter="showRdap(\\'' + escAttr(p.cidr) + '\\',this)">' + escHtml(p.cidr) + '<span class="rdap-tip"></span></span></td>' +
        '<td class="px-3 py-2.5 text-cf-gray">' + (p.asn != null ? p.asn : '—') + '</td>' +
        '<td class="px-3 py-2.5">' + statusBadge + '</td>' +
        '<td class="px-3 py-2.5">' + irrBadge + '</td>' +
        '<td class="px-3 py-2.5">' + rpkiBadge + '</td>' +
        '<td class="px-3 py-2.5 text-cf-gray align-top max-w-[320px] whitespace-normal break-words">' + descHtml + '</td>' +
        '<td class="px-3 py-2.5 flex gap-1 items-center">' +
          parentToggleHtml +
          '<button onclick="event.stopPropagation();revalidatePrefix(\\'' + keyAttr + '\\')" class="text-cf-gray hover:text-cf-orange" title="Re-validate (RPKI/IRR)"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg></button>' +
          '<button onclick="event.stopPropagation();openLgModal(\\'' + escAttr(p.cidr) + '\\',\\'' + accountArg + '\\')" class="text-cf-gray hover:text-cf-orange" title="Looking Glass"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg></button>' +
          '<button onclick="event.stopPropagation();openBindingModal(\\'' + keyAttr + '\\',\\'' + escAttr(p.cidr) + '\\')" class="text-cf-gray hover:text-cf-orange" title="Add Service Binding"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"/></svg></button>' +
          (!isChildPrefixSpaceFull(rowKey, p.cidr) && !p.on_demand_locked && hasDefaultBinding(rowKey, p.cidr) !== false ? '<button onclick="event.stopPropagation();openChildPrefixModal(\\'' + keyAttr + '\\',\\'' + escAttr(p.cidr) + '\\')" class="text-cf-gray hover:text-cf-orange" title="Add Child Prefix"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h8m-8 6h16M14 12h2m2 0h2m-2-2v4"/></svg></button>' : '') +
          (!p.on_demand_locked ? '<button onclick="event.stopPropagation();openDelegationModal(\\'' + keyAttr + '\\',\\'' + escAttr(p.cidr) + '\\')" class="text-cf-gray hover:text-cf-orange" title="Delegate Prefix"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg></button>' : '') +
          (p.approved !== 'V' ? '<button onclick="event.stopPropagation();confirmDeletePrefix(\\'' + keyAttr + '\\',\\'' + escAttr(p.cidr) + '\\')" class="text-cf-gray hover:text-red-400" title="Delete Prefix"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>' : '') +
        '</td>' +
      '</tr>';
    }

    // Container-kind precedence used when CIDRs are equal: a BGP sub-prefix
    // "contains" a delegation/binding of the same CIDR, and a delegation
    // contains an equal-CIDR binding. Higher number = more container-like.
    var CHILD_KIND_PRIORITY = { bgp: 3, delegation: 2, binding: 1 };

    // Order siblings by address: IPv4 before IPv6, then network ascending,
    // then shorter mask (less specific) first, then container-kind precedence.
    function sortChildSiblings(nodes) {
      nodes.sort(function (a, b) {
        var pa = a.parsed, pb = b.parsed;
        if (!pa || !pb) {
          if (!pa && !pb) return 0;
          return pa ? -1 : 1;
        }
        if (pa.v6 !== pb.v6) return pa.v6 ? 1 : -1;
        if (pa.network !== pb.network) return pa.network < pb.network ? -1 : 1;
        if (pa.maskLen !== pb.maskLen) return pa.maskLen - pb.maskLen;
        return (CHILD_KIND_PRIORITY[b.kind] || 0) - (CHILD_KIND_PRIORITY[a.kind] || 0);
      });
    }

    // Build a CIDR-containment tree out of the parent's BGP sub-prefixes,
    // delegations, and service bindings. Each node nests under the most-specific
    // item that contains it; items with no container become roots (direct
    // children of the parent prefix row). Returns an ordered array of roots.
    function buildChildTree(parent, data) {
      var items = [];
      (data.bgp_prefixes || []).forEach(function (x) { items.push({ kind: 'bgp', cidr: x.cidr, parsed: parseCIDR(x.cidr), data: x, children: [] }); });
      (data.delegations || []).forEach(function (x) { items.push({ kind: 'delegation', cidr: x.cidr, parsed: parseCIDR(x.cidr), data: x, children: [] }); });
      if (!hideBindings) (data.bindings || []).forEach(function (x) { items.push({ kind: 'binding', cidr: x.cidr, parsed: parseCIDR(x.cidr), data: x, children: [] }); });

      // The whole-prefix BGP advertisement (cidr == parent) is the parent-level
      // route, not a more-specific child; exclude it from being a container so
      // it stays a flat sibling rather than nesting every other item under it.
      function isWholePrefixBgp(it) {
        return it.kind === 'bgp' && parent.cidr && cidrEquals(it.cidr, parent.cidr);
      }
      function canContain(container, item) {
        if (container === item) return false;
        if (!container.parsed || !item.parsed) return false;
        if (isWholePrefixBgp(container)) return false;
        if (!cidrContains(container.parsed, item.parsed)) return false;
        if (container.parsed.maskLen === item.parsed.maskLen) {
          // Equal CIDR: only a higher-precedence kind acts as container.
          return (CHILD_KIND_PRIORITY[container.kind] || 0) > (CHILD_KIND_PRIORITY[item.kind] || 0);
        }
        return true;
      }

      var roots = [];
      items.forEach(function (it) {
        var best = null;
        items.forEach(function (cand) {
          if (!canContain(cand, it)) return;
          if (!best) { best = cand; return; }
          if (cand.parsed.maskLen > best.parsed.maskLen) best = cand;
          else if (cand.parsed.maskLen === best.parsed.maskLen && (CHILD_KIND_PRIORITY[cand.kind] || 0) > (CHILD_KIND_PRIORITY[best.kind] || 0)) best = cand;
        });
        if (best) best.children.push(it);
        else roots.push(it);
      });

      sortChildSiblings(roots);
      items.forEach(function (it) { sortChildSiblings(it.children); });
      return roots;
    }

    function renderChildRows(parent, data) {
      var prefixId = parent.id;
      var rowKey = prefixKey(parent._account_id, prefixId);
      var keyAttr = escAttr(rowKey);
      var accountArg = escAttr(parent._account_id);
      var childAccountCell = activeAccountId === 'all' ? '<td class="px-3 py-2.5">' + accountBadge(parent._account_id, parent._account_label) + '</td>' : '';

      // Depth 0 reproduces the previous flat indent (pl-8 ≈ 2rem = 32px); each
      // nested level adds a fixed step so containment reads as a hierarchy.
      function indentPx(depth) { return 32 + depth * 20; }

      function bindingRowHtml(b, depth, connector) {
        return '<tr class="child-row border-b border-cf-border">' +
          '<td class="px-2"></td>' +
          '<td class="px-3"></td>' +
          '<td class="px-2"></td>' +
          childAccountCell +
          '<td class="px-3 font-mono text-cf-gray" style="padding-left:' + indentPx(depth) + 'px"><span class="text-purple-400 mr-1">' + connector + '</span> <span class="badge-service">' + escHtml(b.service_name) + '</span> <span class="text-cf-gray ml-1">' + escHtml(b.cidr) + '</span></td>' +
          '<td class="px-3"></td>' +
          '<td class="px-3"><span class="badge-' + (b.provisioning && b.provisioning.state === 'active' ? 'valid' : 'pending') + '">' + escHtml(b.provisioning ? (b.provisioning.state.charAt(0).toUpperCase() + b.provisioning.state.slice(1)) : 'Unknown') + '</span></td>' +
          '<td class="px-3"></td><td class="px-3"></td><td class="px-3"></td>' +
          '<td class="px-3"><button onclick="event.stopPropagation();confirmDeleteBinding(\\'' + keyAttr + '\\',\\'' + escAttr(b.id) + '\\',\\'' + escAttr(b.service_name) + '\\',\\'' + escAttr(b.cidr) + '\\')" class="text-cf-gray hover:text-red-400" title="Delete Binding"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button></td>' +
        '</tr>';
      }

      function delegationRowHtml(del, depth, connector) {
        var delDesc = del.description || '';
        var descCell = '<span id="del-desc-' + keyAttr + '::' + escAttr(del.id) + '" class="del-desc-display" style="display:inline-flex;align-items:center;gap:4px">' +
          (delDesc ? '<span class="text-cf-gray text-[10px] max-w-[160px] truncate" title="' + escAttr(delDesc) + '">' + escHtml(delDesc) + '</span>' : '<span class="text-cf-gray text-[10px] italic opacity-50">No description</span>') +
          '<button onclick="event.stopPropagation();startEditDelegationDesc(\\'' + escAttr(del.id) + '\\',\\'' + keyAttr + '\\',\\'' + escAttr(delDesc) + '\\')" class="text-cf-gray hover:text-cf-orange" title="Edit description"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg></button>' +
        '</span>';
        return '<tr class="child-row border-b border-cf-border">' +
          '<td class="px-2"></td>' +
          '<td class="px-3"></td>' +
          '<td class="px-2"><svg class="w-3 h-3 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg></td>' +
          childAccountCell +
          '<td class="px-3 font-mono text-cf-gray" style="padding-left:' + indentPx(depth) + 'px"><span class="text-teal-400 mr-1">' + connector + '</span> <span class="badge-delegation">Delegation</span> <span class="text-cf-gray ml-1">' + escHtml(del.cidr) + '</span></td>' +
          '<td class="px-3"></td>' +
          '<td class="px-3 text-cf-gray text-[10px] font-mono" title="Delegated Account ID">' + escHtml(del.delegated_account_id) + '</td>' +
          '<td class="px-3"></td><td class="px-3"></td>' +
          '<td class="px-3">' + descCell + '</td>' +
          '<td class="px-3"><button onclick="event.stopPropagation();confirmDeleteDelegation(\\'' + keyAttr + '\\',\\'' + escAttr(del.id) + '\\',\\'' + escAttr(del.cidr) + '\\',\\'' + escAttr(del.delegated_account_id) + '\\')" class="text-cf-gray hover:text-red-400" title="Delete Delegation"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button></td>' +
        '</tr>';
      }

      function bgpRowHtml(bp, depth, connector) {
        // A BGP prefix equal to its parent is the whole-prefix advertisement,
        // not a more-specific "child" prefix.
        var bgpIsFullPrefix = parent.cidr && cidrEquals(bp.cidr, parent.cidr);
        var bgpAdv = bp.on_demand && bp.on_demand.advertised;
        var bgpLocked = bp.on_demand && bp.on_demand.on_demand_locked;
        // Only allow advertise/withdraw when the sub-prefix has a known (active) state.
        var bgpActive = bp.on_demand && (bp.on_demand.advertised === true || bp.on_demand.advertised === false);
        var bgpDelegationIcon = bgpHasDelegation(rowKey, bp.cidr) ? '<svg class="w-3 h-3 text-teal-400 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg>' : '';
        var bgpToggleTip = bgpLocked
          ? 'This sub-prefix is locked and cannot be advertised. Contact your Cloudflare account team to unlock.'
          : bgpAdv
            ? 'Currently advertised. Click to withdraw this sub-prefix and stop announcing it via BGP.'
            : 'Currently withdrawn. Click to advertise this sub-prefix and begin announcing it via BGP.';
        var toggleHtml = !bgpActive ? '' :
          '<span class="validation-hover" onclick="event.stopPropagation()"><button class="toggle-btn' + (bgpAdv ? ' active' : '') + '"' +
          (bgpLocked ? ' disabled' : ' onclick="event.stopPropagation();confirmToggle(\\'' + keyAttr + '\\',\\'' + bp.id + '\\',' + (bgpAdv ? 'false' : 'true') + ',\\'' + escAttr(bp.cidr) + '\\')"') +
          '><span class="toggle-knob"></span></button><span class="validation-tip">' + bgpToggleTip + '</span></span>';
        var bgpDelegateBtn = !bgpLocked ? '<button onclick="event.stopPropagation();openDelegationModal(\\'' + keyAttr + '\\',\\'' + escAttr(bp.cidr) + '\\')" class="text-cf-gray hover:text-cf-orange" title="Delegate Prefix"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"/></svg></button>' : '';
        var bgpDeleteBtn = !bgpLocked ? '<button onclick="event.stopPropagation();confirmDeleteBgpPrefix(\\'' + keyAttr + '\\',\\'' + escAttr(bp.id) + '\\',\\'' + escAttr(bp.cidr) + '\\')" class="text-cf-gray hover:text-red-400" title="' + (bgpIsFullPrefix ? 'Delete BGP Prefix' : 'Delete Child Prefix') + '"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>' : '';

        return '<tr class="child-row border-b border-cf-border">' +
          '<td class="px-2"></td>' +
          '<td class="px-3"></td>' +
          '<td class="px-2">' + (bgpLocked ? '<span class="info-tip" tabindex="0" style="cursor:help"><svg class="w-3 h-3 text-yellow-500" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd"/></svg><span class="info-bubble" style="width:220px">This prefix is locked. The advertisement state cannot be modified. To unlock, contact your Cloudflare account team.</span></span>' : '') + bgpDelegationIcon + '</td>' +
          childAccountCell +
          '<td class="px-3 font-mono" style="color:var(--text-strong);padding-left:' + indentPx(depth) + 'px"><span class="text-cf-orange mr-1">' + connector + '</span> <span class="cidr-hover" onmouseenter="showRdap(\\'' + escAttr(bp.cidr) + '\\',this)">' + escHtml(bp.cidr) + '<span class="rdap-tip"></span></span></td>' +
          '<td class="px-3 text-cf-gray">' + (bp.asn != null ? bp.asn : '—') + '</td>' +
          '<td class="px-3">' + bgpStatusBadgeHtml(bp.on_demand ? bp.on_demand.advertised : undefined) + '</td>' +
          '<td class="px-3"></td>' +
          '<td class="px-3"></td>' +
          '<td class="px-3"></td>' +
          '<td class="px-3 flex gap-1 items-center">' + toggleHtml + '<button onclick="event.stopPropagation();openLgModal(\\'' + escAttr(bp.cidr) + '\\',\\'' + accountArg + '\\')" class="text-cf-gray hover:text-cf-orange" title="Looking Glass"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg></button>' + bgpDelegateBtn + bgpDeleteBtn + '</td>' +
        '</tr>';
      }

      function renderNode(node, depth, isLast) {
        var connector = isLast ? '&#9492;&#9472;' : '&#9500;&#9472;';
        var out;
        if (node.kind === 'binding') out = bindingRowHtml(node.data, depth, connector);
        else if (node.kind === 'delegation') out = delegationRowHtml(node.data, depth, connector);
        else out = bgpRowHtml(node.data, depth, connector);
        for (var k = 0; k < node.children.length; k++) {
          out += renderNode(node.children[k], depth + 1, k === node.children.length - 1);
        }
        return out;
      }

      // Surface the default-service-binding prerequisite prominently as soon as
      // the row is expanded, so it's clear a binding must exist before any BGP
      // child prefixes can be created (Cloudflare rejects otherwise).
      var noticeHtml = '';
      if (!parent.on_demand_locked && hasDefaultBinding(rowKey, parent.cidr) === false) {
        var colspan = activeAccountId === 'all' ? '11' : '10';
        noticeHtml = '<tr class="child-row border-b border-cf-border"><td colspan="' + colspan + '" class="px-3 pl-8 py-2.5">' +
          '<div class="flex items-center gap-2 text-[11px]">' +
            '<svg class="w-4 h-4 flex-shrink-0" style="color:#eab308" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>' +
            '<span style="color:var(--text-primary)">A <strong>default service binding</strong> is required before you can create BGP child prefixes on this prefix.</span>' +
            '<button onclick="event.stopPropagation();openBindingModal(\\'' + keyAttr + '\\',\\'' + escAttr(parent.cidr) + '\\')" class="ml-1 px-2 py-0.5 rounded border border-cf-border text-cf-gray hover:border-cf-orange hover:text-cf-orange transition" style="white-space:nowrap">Add Service Binding</button>' +
          '</div>' +
        '</td></tr>';
      }

      var roots = buildChildTree(parent, data);
      if (roots.length === 0) {
        return noticeHtml + '<tr class="child-row border-b border-cf-border"><td colspan="' + (activeAccountId === 'all' ? '11' : '10') + '" class="px-3 pl-8 py-2 text-cf-gray italic">No BGP sub-prefixes, service bindings, or delegations</td></tr>';
      }
      var html = noticeHtml;
      for (var r = 0; r < roots.length; r++) {
        html += renderNode(roots[r], 0, r === roots.length - 1);
      }
      return html;
    }

    // ─── Row Expansion ────────────────────────────────────────────
    async function readChildResourceResponse(response, label) {
      var data;
      try { data = await response.json(); } catch (_e) { throw new Error(label + ' returned an invalid response'); }
      if (!response.ok || data.error) throw new Error(data.error || ('Failed to load ' + label));
      return data;
    }

    async function toggleRow(rowKey) {
      if (expandedRows[rowKey]) {
        expandedRows[rowKey] = false;
        renderPrefixTable();
        return;
      }
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      expandedRows[rowKey] = true;
      if (!childData[rowKey]) {
        childData[rowKey] = { bgp_prefixes: [], bindings: [], delegations: [], loading: true };
        renderPrefixTable();
        try {
          var base = '/api/prefixes/' + encodeURIComponent(prefix.id);
          var qs = '?account_id=' + encodeURIComponent(prefix._account_id);
          var results = await Promise.all([fetch(base + '/bgp' + qs), fetch(base + '/bindings' + qs), fetch(base + '/delegations' + qs)]);
          var childResults = await Promise.all([
            readChildResourceResponse(results[0], 'BGP prefixes'),
            readChildResourceResponse(results[1], 'service bindings'),
            readChildResourceResponse(results[2], 'delegations')
          ]);
          var bgpData = childResults[0];
          var bindData = childResults[1];
          var delData = childResults[2];
          childData[rowKey] = {
            bgp_prefixes: bgpData.bgp_prefixes || [], bindings: bindData.bindings || [],
            delegations: delData.delegations || [], loading: false
          };
        } catch (e) {
          childData[rowKey] = { bgp_prefixes: [], bindings: [], delegations: [], loading: false, error: String(e) };
        }
      }
      renderPrefixTable();
    }

    // ─── Advertisement Toggle ─────────────────────────────────────
    function confirmToggle(rowKey, bgpPrefixId, newState, cidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      pendingToggle = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, bgpPrefixId: bgpPrefixId, advertised: newState, cidr: cidr };
      var action = newState ? 'ADVERTISE' : 'WITHDRAW';
      document.getElementById('confirm-message').innerHTML =
        'Are you sure you want to <strong>' + action + '</strong> the BGP prefix <strong class="font-mono">' + escHtml(cidr) + '</strong>?<br><br>' +
        '<span class="text-red-500">This will ' + (newState ? 'start announcing' : 'stop announcing') + ' this prefix to the Internet.</span>' +
        '<div id="confirm-am-warning"></div>';
      document.getElementById('confirm-modal').classList.remove('hidden');
      if (!newState) amPopulateConfirmWarning(prefix._account_id, [cidr]);
    }

    function closeConfirmModal() {
      document.getElementById('confirm-modal').classList.add('hidden');
      pendingToggle = null;
    }

    async function executeToggle() {
      if (!pendingToggle) return;
      var t = pendingToggle;
      closeConfirmModal();

      // Handle parent-level toggle
      if (t.isParent) {
        await executeParentToggle(t);
        return;
      }

      try {
        var resp = await fetch('/api/prefixes/' + t.prefixId + '/bgp/' + t.bgpPrefixId + '/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ advertised: t.advertised, account_id: t.accountId })
        });
        var data = await resp.json();
        if (data.ok) {
          // Refresh parent prefix data and child data
          delete childData[t.rowKey];
          await loadPrefixes();
          // Re-expand the row to show updated child data
          if (!expandedRows[t.rowKey]) {
            toggleRow(t.rowKey);
          }
          refreshActivityLog();
        } else {
          showInlineMsg('prefix-msg', 'Toggle failed: ' + (data.error || 'Unknown error'), 'error');
        }
      } catch (e) {
        showInlineMsg('prefix-msg', 'Toggle failed: ' + e, 'error');
      }
    }

    // ─── Parent Prefix Toggle ─────────────────────────────────────
    async function confirmParentToggle(rowKey, newState, cidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      var action = newState ? 'ADVERTISE' : 'WITHDRAW';
      document.getElementById('confirm-message').innerHTML =
        'Are you sure you want to <strong>' + action + '</strong> prefix <strong class="font-mono">' + escHtml(cidr) + '</strong>?<br><br>' +
        '<span class="text-red-500">This will ' + (newState ? 'start announcing' : 'stop announcing') + ' all BGP sub-prefixes under this prefix to the Internet.</span>' +
        '<div id="confirm-am-warning"></div>';

      // We need to fetch BGP sub-prefixes to toggle them
      pendingToggle = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, advertised: newState, cidr: cidr, isParent: true };
      document.getElementById('confirm-modal').classList.remove('hidden');
      if (!newState) amPopulateConfirmWarning(prefix._account_id, [cidr]);
    }

    async function executeParentToggle(t) {
      try {
        // Fetch BGP sub-prefixes if not cached
        var bgpPrefixes;
        if (childData[t.rowKey] && childData[t.rowKey].bgp_prefixes) {
          bgpPrefixes = childData[t.rowKey].bgp_prefixes;
        } else {
          var resp = await fetch('/api/prefixes/' + t.prefixId + '/bgp?account_id=' + encodeURIComponent(t.accountId));
          var data = await resp.json();
          bgpPrefixes = data.bgp_prefixes || [];
        }

        var errors = [];
        var toggled = 0;
        var skipped = 0;
        for (var i = 0; i < bgpPrefixes.length; i++) {
          var bp = bgpPrefixes[i];
          if (bp.on_demand && bp.on_demand.on_demand_locked) { skipped++; continue; }
          if (bp.on_demand && bp.on_demand.advertised === t.advertised) { skipped++; continue; }
          try {
            var toggleResp = await fetch('/api/prefixes/' + t.prefixId + '/bgp/' + bp.id + '/toggle', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ advertised: t.advertised, account_id: t.accountId })
            });
            var toggleData = await toggleResp.json();
            if (toggleData.ok) {
              toggled++;
            } else {
              errors.push(bp.cidr + ': ' + (toggleData.error || 'Failed'));
            }
          } catch (err) {
            errors.push(bp.cidr + ': ' + err);
          }
        }

        if (errors.length > 0) {
          showInlineMsg('prefix-msg', 'Toggled ' + toggled + ' sub-prefix(es), but ' + errors.length + ' failed: ' + errors.join('; '), 'error');
        } else if (toggled === 0) {
          showInlineMsg('prefix-msg', 'No sub-prefixes were toggled. They may all be locked or already in the desired state.' + (skipped > 0 ? ' (' + skipped + ' skipped)' : ''), 'error');
        } else {
          showInlineMsg('prefix-msg', 'Toggled ' + toggled + ' sub-prefix(es).', 'success');
        }

        // Refresh
        delete childData[t.rowKey];
        loadPrefixes();
        refreshActivityLog();
      } catch (e) {
        showInlineMsg('prefix-msg', 'Toggle failed: ' + e, 'error');
      }
    }

    // ─── Description Editing ──────────────────────────────────────
    function startEditDescription(prefixId, currentDesc) {
      var display = document.getElementById('desc-display-' + prefixId);
      var edit = document.getElementById('desc-edit-' + prefixId);
      if (display) display.classList.add('hidden');
      if (edit) {
        edit.classList.remove('hidden');
        var input = edit.querySelector('input');
        if (input) {
          input.value = currentDesc || '';
          input.focus();
          input.select();
        }
      }
    }

    function cancelEditDescription(prefixId) {
      var display = document.getElementById('desc-display-' + prefixId);
      var edit = document.getElementById('desc-edit-' + prefixId);
      if (display) display.classList.remove('hidden');
      if (edit) edit.classList.add('hidden');
    }

    async function saveDescription(rowKey, newDesc) {
      var display = document.getElementById('desc-display-' + rowKey);
      var edit = document.getElementById('desc-edit-' + rowKey);
      var spinner = document.getElementById('desc-spinner-' + rowKey);

      // Find current description to compare
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      var prefixId = prefix.id;
      if (prefix && newDesc === (prefix.description || '')) {
        cancelEditDescription(rowKey);
        return;
      }

      if (spinner) spinner.classList.remove('hidden');
      var input = edit ? edit.querySelector('input') : null;
      if (input) input.disabled = true;

      try {
        var resp = await fetch('/api/prefixes/' + encodeURIComponent(prefixId) + '/description', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ description: newDesc, account_id: prefix._account_id })
        });
        var data = await resp.json();
        if (data.ok) {
          // Update local data
          if (prefix) prefix.description = newDesc;
          updateTagFilter();
          renderPrefixTable();
          refreshActivityLog();
        } else {
          showInlineMsg('prefix-msg', 'Failed to update description: ' + (data.error || 'Unknown error'), 'error');
          cancelEditDescription(rowKey);
        }
      } catch (e) {
        showInlineMsg('prefix-msg', 'Failed to update description: ' + e, 'error');
        cancelEditDescription(rowKey);
      } finally {
        if (spinner) spinner.classList.add('hidden');
        if (input) input.disabled = false;
      }
    }

    // ─── Bulk Selection ───────────────────────────────────────────
    function getCurrentPageIds() {
      var startIdx = (currentPage - 1) * pageSize;
      var endIdx = Math.min(startIdx + pageSize, filteredPrefixes.length);
      var ids = new Set();
      for (var i = startIdx; i < endIdx; i++) ids.add(prefixKey(filteredPrefixes[i]._account_id, filteredPrefixes[i].id));
      return ids;
    }

    function toggleSelectAll(checkbox) {
      var checkboxes = document.querySelectorAll('.prefix-checkbox');
      var pageIds = getCurrentPageIds();
      if (checkbox.checked) {
        checkboxes.forEach(function(cb) { if (!cb.disabled) { cb.checked = true; selectedPrefixes.add(cb.value); } });
      } else {
        checkboxes.forEach(function(cb) { cb.checked = false; });
        pageIds.forEach(function(id) { selectedPrefixes.delete(id); });
      }
      updateBulkBar();
    }

    function updateBulkSelection() {
      var pageIds = getCurrentPageIds();
      pageIds.forEach(function(id) { selectedPrefixes.delete(id); });
      var checkboxes = document.querySelectorAll('.prefix-checkbox:checked');
      checkboxes.forEach(function(cb) { selectedPrefixes.add(cb.value); });
      updateBulkBar();
      // Update select-all checkbox state (only count enabled checkboxes)
      var allCbs = document.querySelectorAll('.prefix-checkbox:not(:disabled)');
      var selectAllCb = document.getElementById('select-all-checkbox');
      if (selectAllCb) {
        selectAllCb.checked = allCbs.length > 0 && checkboxes.length === allCbs.length;
        selectAllCb.indeterminate = checkboxes.length > 0 && checkboxes.length < allCbs.length;
      }
    }

    function updateBulkBar() {
      var bar = document.getElementById('bulk-action-bar');
      var count = selectedPrefixes.size;
      if (count === 0) {
        bar.classList.add('hidden');
      } else {
        bar.classList.remove('hidden');
        document.getElementById('bulk-count').textContent = count + ' prefix' + (count === 1 ? '' : 'es') + ' selected';
      }
    }

    function clearSelection() {
      selectedPrefixes.clear();
      var checkboxes = document.querySelectorAll('.prefix-checkbox');
      checkboxes.forEach(function(cb) { cb.checked = false; });
      var selectAllCb = document.getElementById('select-all-checkbox');
      if (selectAllCb) { selectAllCb.checked = false; selectAllCb.indeterminate = false; }
      updateBulkBar();
    }

    function bulkToggle(advertised) {
      if (selectedPrefixes.size === 0) return;
      var action = advertised ? 'ADVERTISE' : 'WITHDRAW';
      var selectedKeys = Array.from(selectedPrefixes);
      var selected = selectedKeys.map(prefixByKey).filter(Boolean);

      var listHtml = selected.map(function(p) {
        var badge = statusBadgeHtml(p);
        var lockNote = p.on_demand_locked ? ' <span class="text-red-500">(locked - will be skipped)</span>' : '';
        return '<div class="flex items-center gap-2 py-1">' + (activeAccountId === 'all' ? accountBadge(p._account_id, p._account_label) : '') + badge + ' <span>' + escHtml(p.cidr) + '</span>' + lockNote + '</div>';
      }).join('');

      var lockedCount = selected.filter(function(p) { return p.on_demand_locked; }).length;

      document.getElementById('bulk-confirm-title').textContent = 'Confirm Bulk ' + (advertised ? 'Advertise' : 'Withdraw');
      document.getElementById('bulk-confirm-message').innerHTML =
        'Are you sure you want to <strong>' + action + '</strong> the following ' + selected.length + ' prefix' + (selected.length === 1 ? '' : 'es') + '?';
      document.getElementById('bulk-confirm-list').innerHTML = listHtml;

      var warningEl = document.getElementById('bulk-confirm-warning');
      if (lockedCount > 0) {
        warningEl.textContent = lockedCount + ' locked prefix' + (lockedCount === 1 ? '' : 'es') + ' will be skipped.';
        warningEl.classList.remove('hidden');
      } else {
        warningEl.classList.add('hidden');
      }

      document.getElementById('bulk-confirm-results').classList.add('hidden');
      document.getElementById('bulk-confirm-btn').disabled = false;
      document.getElementById('bulk-confirm-btn').textContent = 'Confirm';
      var amWarnEl = document.getElementById('bulk-confirm-am-warning');
      if (amWarnEl) amWarnEl.innerHTML = '';
      pendingBulkToggle = { prefixes: selected, advertised: advertised };
      document.getElementById('bulk-confirm-modal').classList.remove('hidden');
      if (!advertised) amPopulateBulkWarning(selected);
    }

    function closeBulkConfirmModal() {
      document.getElementById('bulk-confirm-modal').classList.add('hidden');
      pendingBulkToggle = null;
    }

    async function executeBulkToggle() {
      if (!pendingBulkToggle) return;
      var t = pendingBulkToggle;
      var btn = document.getElementById('bulk-confirm-btn');
      btn.disabled = true;
      btn.textContent = 'Processing...';

      try {
        var groups = {};
        t.prefixes.forEach(function(p) {
          if (!groups[p._account_id]) groups[p._account_id] = [];
          groups[p._account_id].push(p.id);
        });
        var responses = await Promise.all(Object.keys(groups).map(async function(accountId) {
          try {
            var resp = await fetch('/api/prefixes/bulk-toggle', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ prefix_ids: groups[accountId], advertised: t.advertised, account_id: accountId })
            });
            var result = await resp.json();
            if (!resp.ok || !result.ok) return { accountId: accountId, error: result.error || 'Request failed', results: [] };
            return { accountId: accountId, results: result.results || [] };
          } catch (e) { return { accountId: accountId, error: String(e), results: [] }; }
        }));
        var data = {
          ok: responses.some(function(r) { return r.results.length > 0; }),
          results: responses.reduce(function(all, r) {
            return all.concat(r.results.map(function(item) { item._account_id = r.accountId; return item; }));
          }, []),
          errors: responses.filter(function(r) { return r.error; })
        };
        if (data.results) {
          var totalToggled = 0, totalSkipped = 0, totalErrors = 0;
          var resultLines = data.results.map(function(r) {
            totalToggled += r.toggled;
            totalSkipped += r.skipped;
            totalErrors += r.errors.length;
            var status = r.toggled > 0 ? '<span class="badge-valid">OK</span>' : (r.errors.length > 0 ? '<span class="badge-invalid">Error</span>' : '<span class="badge-unknown">Skipped</span>');
            return '<div class="py-1">' + status + ' ' + (activeAccountId === 'all' ? accountBadge(r._account_id) : '') + ' <span class="font-mono">' + escHtml(r.cidr || r.prefix_id) + '</span> — ' + r.toggled + ' toggled, ' + r.skipped + ' skipped' + (r.errors.length > 0 ? ', ' + r.errors.length + ' error(s)' : '') + '</div>';
          });

          var requestErrorLines = data.errors.map(function(r) {
            totalErrors++;
            return '<div class="py-1"><span class="badge-invalid">Error</span> ' + accountBadge(r.accountId) + ' ' + escHtml(r.error) + '</div>';
          });
          var resultsEl = document.getElementById('bulk-confirm-results');
          resultsEl.innerHTML =
            '<div class="border border-cf-border rounded-lg p-2 mb-2">' +
              '<div class="font-medium mb-1" style="color:var(--text-strong)">Results: ' + totalToggled + ' toggled, ' + totalSkipped + ' skipped, ' + totalErrors + ' error(s)</div>' +
              resultLines.concat(requestErrorLines).join('') +
            '</div>';
          resultsEl.classList.remove('hidden');

          btn.textContent = 'Done';
          // Refresh data
          clearSelection();
          loadPrefixes();
          refreshActivityLog();
        } else {
          var errEl = document.getElementById('bulk-confirm-results');
          errEl.innerHTML = '<span class="inline-msg inline-msg-error">Bulk toggle failed: ' + escHtml(data.error || 'Unknown error') + '</span>';
          errEl.classList.remove('hidden');
        }
      } catch (e) {
        var errEl2 = document.getElementById('bulk-confirm-results');
        errEl2.innerHTML = '<span class="inline-msg inline-msg-error">Bulk toggle failed: ' + escHtml(String(e)) + '</span>';
        errEl2.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    }

    // ─── Service Binding Modal ─────────────────────────────────────

    // CIDR / IP math helpers using BigInt for IPv6 support
    function isIPv6(cidr) { return cidr.indexOf(':') !== -1; }

    function parseIPv4(ip) {
      var parts = ip.split('.');
      if (parts.length !== 4) return null;
      var n = BigInt(0);
      for (var i = 0; i < 4; i++) {
        var v = parseInt(parts[i], 10);
        if (isNaN(v) || v < 0 || v > 255) return null;
        n = (n << BigInt(8)) | BigInt(v);
      }
      return n;
    }

    function parseIPv6(ip) {
      // Expand :: shorthand
      var halves = ip.split('::');
      var groups = [];
      if (halves.length > 2) return null;
      if (halves.length === 2) {
        var left = halves[0] ? halves[0].split(':') : [];
        var right = halves[1] ? halves[1].split(':') : [];
        var missing = 8 - left.length - right.length;
        if (missing < 0) return null;
        groups = left.slice();
        for (var m = 0; m < missing; m++) groups.push('0');
        groups = groups.concat(right);
      } else {
        groups = ip.split(':');
      }
      if (groups.length !== 8) return null;
      var n = BigInt(0);
      for (var i = 0; i < 8; i++) {
        var v = parseInt(groups[i] || '0', 16);
        if (isNaN(v) || v < 0 || v > 0xFFFF) return null;
        n = (n << BigInt(16)) | BigInt(v);
      }
      return n;
    }

    function parseCIDR(cidr) {
      var parts = cidr.split('/');
      if (parts.length !== 2) return null;
      var maskLen = parseInt(parts[1], 10);
      if (isNaN(maskLen)) return null;
      var v6 = isIPv6(cidr);
      var totalBits = v6 ? 128 : 32;
      if (maskLen < 0 || maskLen > totalBits) return null;
      var ip = v6 ? parseIPv6(parts[0]) : parseIPv4(parts[0]);
      if (ip === null) return null;
      var mask = totalBits === maskLen ? (v6 ? (BigInt(1) << BigInt(128)) - BigInt(1) : (BigInt(1) << BigInt(32)) - BigInt(1)) :
                 ((BigInt(1) << BigInt(totalBits)) - BigInt(1)) ^ ((BigInt(1) << BigInt(totalBits - maskLen)) - BigInt(1));
      var network = ip & mask;
      return { ip: ip, network: network, mask: mask, maskLen: maskLen, totalBits: totalBits, v6: v6 };
    }

    function cidrContains(parent, child) {
      if (parent.v6 !== child.v6) return false;
      if (child.maskLen < parent.maskLen) return false;
      return (child.network & parent.mask) === parent.network;
    }

    function cidrOverlaps(a, b) {
      if (a.v6 !== b.v6) return false;
      // Two CIDRs overlap if the smaller one's network falls within the larger, or vice versa
      if (a.maskLen <= b.maskLen) {
        return (b.network & a.mask) === a.network;
      } else {
        return (a.network & b.mask) === b.network;
      }
    }

    // Robust (IPv6-normalized) CIDR equality via parseCIDR; falls back to string compare.
    function cidrEquals(a, b) {
      var pa = parseCIDR(a), pb = parseCIDR(b);
      if (!pa || !pb) return a === b;
      return pa.v6 === pb.v6 && pa.maskLen === pb.maskLen && pa.network === pb.network;
    }

    function parentCidrFor(rowKey) {
      var p = prefixByKey(rowKey);
      return p ? p.cidr : '';
    }

    // Dependent resources that must be removed before a prefix (or its
    // equal-to-parent BGP prefix) can be deleted. Child BGP prefixes are those
    // whose CIDR differs from the parent; the equal-to-parent BGP prefix is not
    // counted as a dependency.
    function blockingDependencies(prefixId, parentCidr) {
      var d = childData[prefixId];
      if (!d || d.loading || d.error) {
        return { childBgp: 0, bindings: 0, delegations: 0, total: 1,
                 error: d && d.error ? d.error : 'Dependency data is unavailable' };
      }
      var childBgp = (d.bgp_prefixes || []).filter(function(bp){ return !(parentCidr && cidrEquals(bp.cidr, parentCidr)); });
      var bindings = (d.bindings || []).length;
      var delegations = (d.delegations || []).length;
      return { childBgp: childBgp.length, bindings: bindings, delegations: delegations,
               total: childBgp.length + bindings + delegations };
    }

    function dependencyBlockMessage(deps) {
      if (deps.error) {
        return '<span class="text-red-500">Unable to verify dependent resources.</span><br><br>' +
               escHtml(deps.error) + ' Delete is disabled until the dependency check succeeds.';
      }
      var items = [];
      if (deps.childBgp > 0) items.push(deps.childBgp + ' child BGP prefix' + (deps.childBgp === 1 ? '' : 'es'));
      if (deps.bindings > 0) items.push(deps.bindings + ' service binding' + (deps.bindings === 1 ? '' : 's'));
      if (deps.delegations > 0) items.push(deps.delegations + ' delegation' + (deps.delegations === 1 ? '' : 's'));
      return '<span class="text-red-500">This prefix still has ' + items.join(', ') +
             '.</span><br><br>Please remove ' + (items.length > 1 ? 'them' : 'it') + ' first, then delete this prefix.';
    }

    // Fetch child data (BGP prefixes, bindings, delegations) if not already
    // cached — used by the delete guards where the row may not be expanded.
    async function ensureChildData(rowKey) {
      if (childData[rowKey] && !childData[rowKey].loading) return childData[rowKey];
      var prefix = prefixByKey(rowKey);
      if (!prefix) return null;
      try {
        var base = '/api/prefixes/' + encodeURIComponent(prefix.id);
        var qs = '?account_id=' + encodeURIComponent(prefix._account_id);
        var results = await Promise.all([fetch(base + '/bgp' + qs), fetch(base + '/bindings' + qs), fetch(base + '/delegations' + qs)]);
        var childResults = await Promise.all([
          readChildResourceResponse(results[0], 'BGP prefixes'),
          readChildResourceResponse(results[1], 'service bindings'),
          readChildResourceResponse(results[2], 'delegations')
        ]);
        var bgpData = childResults[0];
        var bindData = childResults[1];
        var delData = childResults[2];
        childData[rowKey] = {
          bgp_prefixes: bgpData.bgp_prefixes || [], bindings: bindData.bindings || [],
          delegations: delData.delegations || [], loading: false
        };
      } catch (e) {
        childData[rowKey] = { bgp_prefixes: [], bindings: [], delegations: [], loading: false, error: String(e) };
      }
      return childData[rowKey];
    }

    function ipToString(n, v6) {
      if (!v6) {
        return [Number((n >> BigInt(24)) & BigInt(255)), Number((n >> BigInt(16)) & BigInt(255)), Number((n >> BigInt(8)) & BigInt(255)), Number(n & BigInt(255))].join('.');
      }
      var groups = [];
      for (var i = 7; i >= 0; i--) {
        groups.push(Number((n >> BigInt(i * 16)) & BigInt(0xFFFF)).toString(16));
      }
      return groups.join(':');
    }

    // Find the next available aligned IP for a given mask length within a parent prefix,
    // skipping over existing bindings. Returns { ip: BigInt|null, error: string|null }.
    function findNextAvailableIp(parentParsed, maskLen, existingBindings, selectedService) {
      var totalBits = parentParsed.v6 ? 128 : 32;
      var blockSize = BigInt(1) << BigInt(totalBits - maskLen);
      var parentSize = BigInt(1) << BigInt(totalBits - parentParsed.maskLen);
      var parentEnd = parentParsed.network + parentSize;

      // Filter out bindings we should ignore for overlap purposes
      // (mirror validateBinding logic: skip parent-level Magic Transit when placing CDN/Spectrum)
      var relevant = [];
      for (var i = 0; i < existingBindings.length; i++) {
        var bp = parseCIDR(existingBindings[i].cidr);
        if (!bp) continue;
        if (isMagicTransit(existingBindings[i].service_name) &&
            bp.maskLen === parentParsed.maskLen &&
            isCdnOrSpectrum(selectedService)) {
          continue;
        }
        relevant.push(bp);
      }

      // Sort by network address
      relevant.sort(function(a, b) {
        if (a.network < b.network) return -1;
        if (a.network > b.network) return 1;
        return 0;
      });

      var candidate = parentParsed.network;

      for (var r = 0; r < relevant.length; r++) {
        if (candidate + blockSize > parentEnd) break;

        var bNet = relevant[r].network;
        var bEnd = bNet + (BigInt(1) << BigInt(totalBits - relevant[r].maskLen));

        // If candidate fits before this binding, we found a gap
        if (candidate + blockSize <= bNet) {
          return { ip: candidate, error: null };
        }

        // If candidate overlaps this binding, jump past it
        if (candidate < bEnd) {
          candidate = bEnd;
          // Align up to the next block boundary
          var remainder = candidate % blockSize;
          if (remainder !== BigInt(0)) {
            candidate = candidate + (blockSize - remainder);
          }
        }
      }

      // Check the last candidate after all bindings
      if (candidate + blockSize <= parentEnd) {
        return { ip: candidate, error: null };
      }

      return { ip: null, error: 'Not enough room for a /' + maskLen + ' binding in this prefix' };
    }

    // Auto-fill the binding IP field with the next available IP for the selected mask length
    function autoFillBindingIp() {
      if (!bindingModalContext) return;
      var parsed = parseCIDR(bindingModalContext.parentCidr);
      if (!parsed) return;

      var existingBindings = (childData[bindingModalContext.rowKey] && childData[bindingModalContext.rowKey].bindings) || [];
      // Skip auto-fill for first binding (CIDR is locked to parent prefix)
      if (existingBindings.length === 0) return;

      var maskSel = document.getElementById('binding-mask');
      var maskLen = parseInt(maskSel.value, 10);
      if (isNaN(maskLen)) return;

      var selectedService = getSelectedServiceName();
      var result = findNextAvailableIp(parsed, maskLen, existingBindings, selectedService);

      var ipInput = document.getElementById('binding-ip');
      var errEl = document.getElementById('binding-error');
      var submitBtn = document.getElementById('binding-submit-btn');

      if (result.ip !== null) {
        ipInput.value = ipToString(result.ip, parsed.v6);
        errEl.classList.add('hidden');
        submitBtn.disabled = false;
      } else {
        ipInput.value = '';
        errEl.textContent = result.error;
        errEl.classList.remove('hidden');
        submitBtn.disabled = true;
      }
    }

    // Returns { services: [...], entitlements: {...} }. Entitlements default to
    // "unknown" (available:false) when the lookup fails so callers don't treat a
    // transient error as "not entitled".
    function emptyEntitlements() {
      return { magic_transit: false, spectrum: false, cdn: false, matched: [], available: false };
    }

    async function loadServices(accountId) {
      if (servicesCache[accountId]) return servicesCache[accountId];
      try {
        var resp = await fetch('/api/services?account_id=' + encodeURIComponent(accountId));
        var data = await resp.json();
        var result = { services: data.services || [], entitlements: data.entitlements || emptyEntitlements() };
        servicesCache[accountId] = result;
        return result;
      } catch (e) {
        return { services: [], entitlements: emptyEntitlements() };
      }
    }

    // ─── Address Maps ───────────────────────────────────────────

    var addressMapsData = { maps: [], zonesUnavailable: false };
    var addressMapWizard = null;
    var amIpSel = null; // shared IP-selector state for wizard + edit flows

    var AM_SPINNER = '<div class="py-8 text-center text-cf-gray"><div class="spinner"></div><span class="ml-2">Loading...</span></div>';
    var AM_IP_PAGE_SIZE = 60;

    // Resolve the account the Address Maps UI operates on. In the aggregate
    // ("all") view the icon is global; eligibility/list span all accounts but
    // single-account actions need a concrete account chosen in the wizard.
    function amActiveAccount() {
      if (activeAccountId && activeAccountId !== 'all') return activeAccountId;
      return null;
    }

    // ─── Withdraw guardrail: warn when mapped IPs would stop serving ────

    var amWithdrawMapsCache = {}; // accountId -> { ts, maps }
    async function amFetchMapsForAccount(accountId) {
      var c = amWithdrawMapsCache[accountId];
      if (c && (Date.now() - c.ts) < 15000) return c.maps;
      var maps = [];
      try {
        var resp = await fetch('/api/address-maps?account_id=' + encodeURIComponent(accountId));
        var data = await resp.json();
        if (resp.ok && !data.error) maps = data.maps || [];
      } catch (e) { maps = []; }
      amWithdrawMapsCache[accountId] = { ts: Date.now(), maps: maps };
      return maps;
    }
    // Invalidate the cache after advertisement/map changes so warnings stay fresh.
    function amInvalidateWithdrawCache() { amWithdrawMapsCache = {}; }

    function amIpInCidrs(ip, parents) {
      var child = parseCIDR(ip + (ip.indexOf(':') !== -1 ? '/128' : '/32'));
      if (!child) return false;
      for (var i = 0; i < parents.length; i++) { if (parents[i] && cidrContains(parents[i], child)) return true; }
      return false;
    }

    // Returns [{ name, ips: [...] }] for maps that have IPs within any of the given cidrs.
    async function amMappedIpsWithin(accountId, cidrs) {
      var maps = await amFetchMapsForAccount(accountId);
      var parents = cidrs.map(parseCIDR).filter(Boolean);
      var out = [];
      maps.forEach(function(m) {
        var matched = (m.ips || []).filter(function(ip) { return amIpInCidrs(ip, parents); });
        if (matched.length) out.push({ name: m.name || '(unnamed)', ips: matched });
      });
      return out;
    }

    function amWithdrawWarningHtml(hits) {
      if (!hits.length) return '';
      var total = hits.reduce(function(n, h) { return n + h.ips.length; }, 0);
      var lines = hits.map(function(h) {
        return '<li><span class="font-mono">' + escHtml(h.ips.join(', ')) + '</span> &rarr; map <strong>' + escHtml(h.name) + '</strong></li>';
      }).join('');
      return '<div class="mt-3 text-[11px] text-yellow-400 border border-yellow-600/40 rounded-lg px-3 py-2">' +
        '<div class="font-semibold mb-1">&#9888; ' + total + ' IP' + (total === 1 ? '' : 's') + ' on this prefix ' + (total === 1 ? 'is' : 'are') + ' used by ' + hits.length + ' address map' + (hits.length === 1 ? '' : 's') + '.</div>' +
        'Withdrawing will stop serving traffic for ' + (total === 1 ? 'that address' : 'those addresses') + ' until the prefix is re-advertised.' +
        '<ul class="list-disc ml-4 mt-1">' + lines + '</ul></div>';
    }

    // Populate the single/parent-toggle confirmation warning (async; advisory).
    async function amPopulateConfirmWarning(accountId, cidrs) {
      var hits = await amMappedIpsWithin(accountId, cidrs);
      var el = document.getElementById('confirm-am-warning');
      if (el) el.innerHTML = amWithdrawWarningHtml(hits);
    }

    // Populate the bulk-withdraw confirmation warning across (possibly multiple) accounts.
    async function amPopulateBulkWarning(selected) {
      var byAccount = {};
      selected.forEach(function(p) { (byAccount[p._account_id] = byAccount[p._account_id] || []).push(p.cidr); });
      var allHits = [];
      var accts = Object.keys(byAccount);
      for (var i = 0; i < accts.length; i++) {
        var hits = await amMappedIpsWithin(accts[i], byAccount[accts[i]]);
        allHits = allHits.concat(hits);
      }
      var el = document.getElementById('bulk-confirm-am-warning');
      if (el) el.innerHTML = amWithdrawWarningHtml(allHits);
    }

    async function refreshAddressMapEligibility() {
      var btn = document.getElementById('address-maps-btn');
      if (!btn) return;
      if (!activeAccountId || savedAccounts.length === 0) { btn.classList.add('hidden'); return; }
      try {
        var resp = await fetch('/api/address-maps/eligibility?account_id=' + encodeURIComponent(activeAccountId));
        var data = await resp.json();
        if (resp.ok && data && data.show) btn.classList.remove('hidden');
        else btn.classList.add('hidden');
      } catch (e) {
        btn.classList.add('hidden');
      }
    }

    function openAddressMapsModal() {
      document.getElementById('address-maps-modal').classList.remove('hidden');
      addressMapWizard = null;
      amManageCtx = null;
      showAddressMapsListView();
      loadAddressMaps();
    }
    function closeAddressMapsModal() {
      document.getElementById('address-maps-modal').classList.add('hidden');
      addressMapWizard = null;
      amManageCtx = null;
      amIpSel = null;
    }
    function showAddressMapsListView() {
      document.getElementById('address-maps-list-view').classList.remove('hidden');
      document.getElementById('address-maps-wizard-view').classList.add('hidden');
    }
    function showAddressMapsWizardView() {
      document.getElementById('address-maps-list-view').classList.add('hidden');
      document.getElementById('address-maps-wizard-view').classList.remove('hidden');
    }

    function amMsg(message, type) {
      var el = document.getElementById('address-maps-msg');
      if (!el) return;
      if (!message) { el.classList.add('hidden'); el.innerHTML = ''; return; }
      var color = type === 'error' ? 'text-red-400 border-red-500' : (type === 'success' ? 'text-green-400 border-green-500' : 'text-cf-gray border-cf-border');
      el.className = 'mb-3 text-xs px-3 py-2 rounded-lg border ' + color;
      el.innerHTML = escHtml(message);
      el.classList.remove('hidden');
    }

    // Find a map in the local cache by id + account.
    function amFindMap(mapId, accountId) {
      return addressMapsData.maps.find(function(m) { return m.id === mapId && m.account_id === accountId; });
    }

    // Background reconcile after an optimistic mutation: silently re-fetch the
    // canonical state and re-render, without the list spinner or clearing the
    // success banner. Keeps the Manage view in sync if it is open.
    function amReconcile() {
      loadAddressMaps(true).then(function() {
        if (amManageCtx) amRenderManage();
      });
    }

    // Load (or silently reconcile) the address-map list. When silent is true the
    // list spinner and banner are left untouched so an optimistic re-render is not
    // visibly disturbed; a failed silent refresh simply leaves the optimistic view
    // in place to be reconciled by the next action or manual refresh.
    async function loadAddressMaps(silent) {
      var listEl = document.getElementById('address-maps-list');
      if (!silent) { listEl.innerHTML = AM_SPINNER; amMsg(''); }
      try {
        var resp = await fetch('/api/address-maps?account_id=' + encodeURIComponent(activeAccountId));
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load address maps');
        addressMapsData = { maps: data.maps || [], zonesUnavailable: !!data.zones_unavailable };
        amInvalidateWithdrawCache();
        renderAddressMapsList();
      } catch (e) {
        if (!silent) listEl.innerHTML = '<div class="py-6 text-center text-red-400 text-xs">' + escHtml(String(e && e.message || e)) + '</div>';
      }
    }

    function renderAddressMapsList() {
      var maps = addressMapsData.maps;
      var countEl = document.getElementById('address-maps-count');
      countEl.textContent = maps.length + ' address map' + (maps.length === 1 ? '' : 's');
      var listEl = document.getElementById('address-maps-list');
      if (maps.length === 0) {
        listEl.innerHTML = '<div class="py-8 text-center text-cf-gray text-xs">No address maps yet. Click "Add Address Map" to create one.</div>';
        return;
      }
      var warn = addressMapsData.zonesUnavailable
        ? '<div class="mb-3 text-[11px] text-yellow-400 border border-yellow-600/40 rounded-lg px-3 py-2">Some domain names could not be resolved (token may be missing Zone: Read). Zone IDs are shown instead.</div>'
        : '';
      var aggregate = activeAccountId === 'all';
      listEl.innerHTML = warn + maps.map(function(m) { return amMapCard(m, aggregate); }).join('');
    }

    function amMapCard(m, aggregate) {
      var scopeBadge = m.scope === 'account'
        ? '<span class="al-badge al-badge-blue">Account</span>'
        : (m.scope === 'zone' ? '<span class="al-badge al-badge-teal">Zone</span>' : '<span class="al-badge">Unscoped</span>');
      var enabledBadge = m.enabled
        ? '<span class="al-badge al-badge-green">Enabled</span>'
        : '<span class="al-badge al-badge-gray">Disabled</span>';
      var nameHtml = m.name
        ? '<span class="font-semibold" style="color:var(--text-strong)">' + escHtml(m.name) + '</span>'
        : '<span class="italic text-cf-gray">Unnamed</span>';
      var acctHtml = aggregate ? ' ' + accountBadge(m.account_id, m.account_label) : '';

      var domainsHtml = '';
      if (m.scope === 'zone') {
        var doms = (m.domains || []).map(function(d) { return '<span class="al-badge">' + escHtml(d.name) + '</span>'; }).join(' ');
        domainsHtml = '<div class="mt-1.5 text-[11px] text-cf-gray">Domains: ' + (doms || '<span class="italic">none</span>') + '</div>';
      } else if (m.scope === 'account') {
        domainsHtml = '<div class="mt-1.5 text-[11px] text-cf-gray">Applies to all zones in the account</div>';
      }

      var ips = m.ips || [];
      var ipPreview = ips.slice(0, 12).map(function(ip) { return '<span class="al-badge" style="font-family:monospace">' + escHtml(ip) + '</span>'; }).join(' ');
      var ipMore = ips.length > 12 ? ' <span class="text-[10px] text-cf-gray">+' + (ips.length - 12) + ' more</span>' : '';
      var ipsHtml = '<div class="mt-1.5 text-[11px] text-cf-gray">IPs (' + ips.length + '): ' + (ipPreview || '<span class="italic">none</span>') + ipMore + '</div>';

      var mapRef = "'" + escAttr(m.id) + "','" + escAttr(m.account_id) + "'";
      var actions = [];
      if (!m.name) actions.push('<button onclick="amPromptName(' + mapRef + ')" class="am-link">Add name</button>');
      else actions.push('<button onclick="amPromptName(' + mapRef + ')" class="am-link">Rename</button>');
      actions.push('<button onclick="amManageMap(' + mapRef + ')" class="am-link">Manage IPs / domains</button>');
      actions.push('<button onclick="amToggleEnabled(' + mapRef + ',' + (m.enabled ? 'false' : 'true') + ')" class="am-link">' + (m.enabled ? 'Disable' : 'Enable') + '</button>');
      if (m.can_delete) actions.push('<button onclick="amDeleteMap(' + mapRef + ')" class="am-link am-link-danger">Delete</button>');

      return '<div class="rounded-lg border border-cf-border p-3 mb-2">' +
        '<div class="flex items-center justify-between gap-2 flex-wrap">' +
          '<div class="flex items-center gap-2 flex-wrap">' + nameHtml + scopeBadge + enabledBadge + acctHtml + '</div>' +
          '<div class="flex items-center gap-2 flex-wrap text-[11px]">' + actions.join('<span class="text-cf-border">|</span>') + '</div>' +
        '</div>' + domainsHtml + ipsHtml + '</div>';
    }

    async function amPromptName(mapId, accountId) {
      var map = addressMapsData.maps.find(function(m) { return m.id === mapId && m.account_id === accountId; });
      var current = map ? map.name : '';
      var name = window.prompt('Address map name', current || '');
      if (name === null) return;
      name = name.trim();
      if (!name) { amMsg('Name cannot be empty.', 'error'); return; }
      // Optimistic: apply the new name locally, then reconcile.
      var m = amFindMap(mapId, accountId);
      var prevName = m ? m.name : undefined;
      if (m) { m.name = name; renderAddressMapsList(); if (amManageCtx) amRenderManage(); }
      try {
        var resp = await fetch('/api/address-maps/' + encodeURIComponent(mapId), {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name, account_id: accountId })
        });
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to update');
        amMsg('Name updated.', 'success');
        amReconcile();
      } catch (e) {
        if (m) { m.name = prevName; renderAddressMapsList(); if (amManageCtx) amRenderManage(); } // roll back
        amMsg(String(e && e.message || e), 'error');
      }
    }

    async function amToggleEnabled(mapId, accountId, enabled) {
      // Optimistic: flip the local state and re-render immediately, then reconcile.
      var m = amFindMap(mapId, accountId);
      var prev = m ? m.enabled : undefined;
      if (m) { m.enabled = enabled; renderAddressMapsList(); }
      try {
        var resp = await fetch('/api/address-maps/' + encodeURIComponent(mapId), {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: enabled, account_id: accountId })
        });
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to update');
        amMsg(enabled ? 'Address map enabled.' : 'Address map disabled.', 'success');
        amReconcile();
      } catch (e) {
        if (m) { m.enabled = prev; renderAddressMapsList(); } // roll back on failure
        amMsg(String(e && e.message || e), 'error');
      }
    }

    function amDeleteMap(mapId, accountId) {
      var map = addressMapsData.maps.find(function(m) { return m.id === mapId && m.account_id === accountId; });
      var enabled = map ? map.enabled : false;
      var message = enabled
        ? 'This address map is enabled. It must be disabled before it can be deleted — it will be disabled and then deleted (any IPs and domains on it are removed with the map). This cannot be undone.'
        : 'Delete this address map? Any IPs and domains on it are removed with the map. This cannot be undone.';
      showConfirm({
        title: 'Delete address map',
        message: message,
        confirmLabel: enabled ? 'Disable & delete' : 'Delete',
        danger: true,
        onConfirm: async function() {
          // Optimistic: remove the card immediately, restore it if the delete fails.
          var idx = addressMapsData.maps.findIndex(function(m) { return m.id === mapId && m.account_id === accountId; });
          var removed = idx >= 0 ? addressMapsData.maps[idx] : null;
          if (idx >= 0) { addressMapsData.maps.splice(idx, 1); renderAddressMapsList(); }
          try {
            var resp = await fetch('/api/address-maps/' + encodeURIComponent(mapId) + '?account_id=' + encodeURIComponent(accountId), { method: 'DELETE' });
            var data = await resp.json();
            if (!resp.ok || data.error) throw new Error(data.error || 'Failed to delete');
            amMsg('Address map deleted.', 'success');
            amReconcile();
          } catch (e) {
            if (removed) { addressMapsData.maps.splice(idx, 0, removed); renderAddressMapsList(); } // roll back
            amMsg(String(e && e.message || e), 'error');
          }
        }
      });
    }

    // ─── Address Map wizard ─────────────────────────────────────

    function startAddressMapWizard() {
      amManageCtx = null;
      var needAccount = activeAccountId === 'all';
      addressMapWizard = {
        needAccount: needAccount,
        accountId: needAccount ? (savedAccounts[0] ? savedAccounts[0].account_id : null) : activeAccountId,
        step: 0,
        name: '',
        scope: 'account',
        zones: null,
        zonesError: '',
        zoneIds: {},
        zoneFilter: '',
        selectedIps: {},
        availableIps: null,
        ipsError: '',
        ipTruncated: false,
        ipPage: 1,
        ipFilter: ''
      };
      showAddressMapsWizardView();
      renderWizard();
    }

    function amWizardSteps() {
      var steps = [];
      if (addressMapWizard.needAccount) steps.push('account');
      steps.push('name');
      steps.push('scope');
      steps.push('ips');
      steps.push('review');
      return steps;
    }
    var AM_STEP_LABELS = { account: 'Account', name: 'Name', scope: 'Scope & Domains', ips: 'IP Addresses', review: 'Review' };

    function renderWizard() {
      var w = addressMapWizard;
      var steps = amWizardSteps();
      var crumbs = steps.map(function(s, i) {
        var active = i === w.step;
        var cls = active ? 'text-cf-orange font-semibold' : (i < w.step ? 'text-cf-gray' : 'text-cf-border');
        return '<span class="' + cls + '">' + escHtml(AM_STEP_LABELS[s]) + '</span>';
      }).join('<span class="text-cf-border mx-1.5">&rsaquo;</span>');

      var body = '';
      var key = steps[w.step];
      if (key === 'account') body = amStepAccount();
      else if (key === 'name') body = amStepName();
      else if (key === 'scope') body = amStepScope();
      else if (key === 'ips') body = amStepIps();
      else if (key === 'review') body = amStepReview();

      var isFirst = w.step === 0;
      var isLast = w.step === steps.length - 1;
      var backBtn = '<button onclick="amWizardBack()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">' + (isFirst ? 'Back to Address Maps' : 'Previous') + '</button>';
      var nextBtn = isLast
        ? '<button id="am-create-btn" onclick="amWizardSubmit()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Create Address Map</button>'
        : '<button onclick="amWizardNext()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Next</button>';

      document.getElementById('address-maps-wizard-view').innerHTML =
        '<div class="mb-3"><button onclick="amWizardBack()" class="text-xs text-cf-orange hover:underline">&larr; Back to Address Maps</button></div>' +
        '<div class="text-[11px] mb-3">' + crumbs + '</div>' +
        '<div id="am-wizard-body">' + body + '</div>' +
        '<div id="am-wizard-error" class="text-[11px] text-red-400 mt-3 hidden"></div>' +
        '<div class="flex justify-between gap-2 mt-4 pt-3 border-t border-cf-border">' + backBtn + nextBtn + '</div>';

      if (key === 'ips') amAfterIpStepRender();
      if (key === 'scope' && w.scope === 'zone') amEnsureZonesLoaded();
    }

    function amWizardErr(msg) {
      var el = document.getElementById('am-wizard-error');
      if (!el) return;
      if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
      el.textContent = msg; el.classList.remove('hidden');
    }

    function amStepAccount() {
      var opts = savedAccounts.map(function(a) {
        var sel = a.account_id === addressMapWizard.accountId ? ' selected' : '';
        return '<option value="' + escAttr(a.account_id) + '"' + sel + '>' + escHtml(a.account_label || a.account_id) + '</option>';
      }).join('');
      return '<h4 class="text-base font-semibold mb-1" style="color:var(--text-strong)">Choose account</h4>' +
        '<p class="text-xs text-cf-gray mb-3">The address map will be created under this account. Available IPs and domains are scoped to it.</p>' +
        '<select onchange="amSetWizardAccount(this.value)" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">' + opts + '</select>';
    }
    function amSetWizardAccount(v) {
      addressMapWizard.accountId = v;
      // Reset account-scoped data so later steps reload.
      addressMapWizard.zones = null;
      addressMapWizard.availableIps = null;
      addressMapWizard.zoneIds = {};
      addressMapWizard.selectedIps = {};
    }

    function amStepName() {
      return '<h4 class="text-base font-semibold mb-1" style="color:var(--text-strong)">Name</h4>' +
        '<p class="text-xs text-cf-gray mb-3">Give the address map a name. (Stored as the map\\'s description in Cloudflare.)</p>' +
        '<input id="am-name-input" type="text" value="' + escAttr(addressMapWizard.name) + '" oninput="addressMapWizard.name=this.value" placeholder="e.g. Production CDN map" class="w-full px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white focus:border-cf-orange focus:outline-none">';
    }

    function amStepScope() {
      var w = addressMapWizard;
      var accChecked = w.scope === 'account' ? ' checked' : '';
      var zoneChecked = w.scope === 'zone' ? ' checked' : '';
      var domainsBlock = '';
      if (w.scope === 'zone') {
        domainsBlock = '<div class="mt-3"><label class="block text-xs text-cf-gray mb-1">Add domains to map (required)</label>' + amZonePickerHtml() + '</div>';
      }
      return '<h4 class="text-base font-semibold mb-1" style="color:var(--text-strong)">Scope</h4>' +
        '<p class="text-xs text-cf-gray mb-3">Choose how this map applies.</p>' +
        '<label class="flex items-start gap-2 text-xs cursor-pointer mb-2"><input type="radio" name="am-scope" value="zone"' + zoneChecked + ' onchange="amSetScope(\\'zone\\')" class="mt-0.5" style="accent-color:#F6821F"><span><span style="color:var(--text-primary)">Zone level</span><span class="block text-[10px] text-cf-gray mt-0.5">Map only applies to the zones/domains specified below.</span></span></label>' +
        '<label class="flex items-start gap-2 text-xs cursor-pointer"><input type="radio" name="am-scope" value="account"' + accChecked + ' onchange="amSetScope(\\'account\\')" class="mt-0.5" style="accent-color:#F6821F"><span><span style="color:var(--text-primary)">Account level</span><span class="block text-[10px] text-cf-gray mt-0.5">Map applies to all zones/domains in this account.</span></span></label>' +
        domainsBlock;
    }
    function amSetScope(scope) {
      addressMapWizard.scope = scope;
      renderWizard();
    }

    function amZonePickerHtml() {
      var w = addressMapWizard;
      if (w.zones === null) {
        return '<div class="text-[11px] text-cf-gray py-2">' + (w.zonesError ? escHtml(w.zonesError) : 'Loading domains...') + '</div>';
      }
      if (w.zones.length === 0) {
        return '<div class="text-[11px] text-yellow-400 py-2">No zones visible to this token. Confirm the API token has Zone: Read and that it is authorized for the account that owns your domains (the account ID configured in Settings must match the account that holds the zones).</div>';
      }
      var filter = (w.zoneFilter || '').toLowerCase();
      var selectedChips = Object.keys(w.zoneIds).filter(function(id) { return w.zoneIds[id]; }).map(function(id) {
        var z = w.zones.find(function(x) { return x.id === id; });
        var nm = z ? z.name : id;
        return '<span class="al-badge">' + escHtml(nm) + ' <button onclick="amToggleZone(\\'' + escAttr(id) + '\\')" class="am-chip-x">&times;</button></span>';
      }).join(' ');
      var rows = w.zones.filter(function(z) { return !filter || z.name.toLowerCase().indexOf(filter) !== -1; }).slice(0, 200).map(function(z) {
        var checked = w.zoneIds[z.id] ? ' checked' : '';
        return '<label class="flex items-center gap-2 text-xs py-1 px-2 hover:bg-cf-border/20 cursor-pointer"><input type="checkbox"' + checked + ' onchange="amToggleZone(\\'' + escAttr(z.id) + '\\')" style="accent-color:#F6821F"><span>' + escHtml(z.name) + '</span></label>';
      }).join('');
      return '<div class="rounded-lg border border-cf-border bg-cf-dark p-2">' +
        '<div class="flex flex-wrap gap-1 mb-2">' + (selectedChips || '<span class="text-[10px] text-cf-gray">No domains selected</span>') + '</div>' +
        '<input type="text" value="' + escAttr(w.zoneFilter || '') + '" oninput="addressMapWizard.zoneFilter=this.value; amRefreshZonePicker()" placeholder="Filter domains..." class="w-full px-2 py-1 mb-1 rounded border border-cf-border bg-cf-dark text-xs text-white focus:border-cf-orange focus:outline-none">' +
        '<div style="max-height:200px;overflow-y:auto">' + rows + '</div></div>';
    }
    function amRefreshZonePicker() {
      var holder = document.getElementById('am-wizard-body');
      if (holder) renderWizard();
    }
    function amToggleZone(id) {
      var w = addressMapWizard;
      w.zoneIds[id] = !w.zoneIds[id];
      renderWizard();
    }
    async function amEnsureZonesLoaded() {
      var w = addressMapWizard;
      if (w.zones !== null) return;
      try {
        var resp = await fetch('/api/zones?account_id=' + encodeURIComponent(w.accountId));
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load domains');
        w.zones = data.zones || [];
        w.zonesError = '';
      } catch (e) {
        w.zones = [];
        w.zonesError = String(e && e.message || e);
      }
      if (amWizardSteps()[w.step] === 'scope' && w.scope === 'zone') renderWizard();
    }

    // ─── IP selector (shared by wizard + edit) ──────────────────

    function amStepIps() {
      return '<h4 class="text-base font-semibold mb-1" style="color:var(--text-strong)">Manage IP Addresses</h4>' +
        '<p class="text-xs text-cf-gray mb-1">Add IP addresses to map (required)</p>' +
        '<p class="text-[11px] text-cf-gray mb-3">Select the IPv4/IPv6 records to associate with this map. These are the individual addresses available from CDN/Spectrum bindings on your onboarded prefixes.</p>' +
        '<div id="am-ip-selector">' + AM_SPINNER + '</div>';
    }

    function amAfterIpStepRender() {
      var w = addressMapWizard;
      if (w.availableIps !== null) { amInitIpSelector(w.availableIps, w.selectedIps, w.ipTruncated, 'wizard', w.ipSkippedNotAdvertised); return; }
      amLoadWizardIps();
    }
    async function amLoadWizardIps() {
      var w = addressMapWizard;
      try {
        var resp = await fetch('/api/address-maps/available-ips?account_id=' + encodeURIComponent(w.accountId));
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load available IPs');
        w.availableIps = data.ips || [];
        w.ipTruncated = !!data.truncated;
        w.ipSkippedNotAdvertised = !!data.skipped_not_advertised;
      } catch (e) {
        w.availableIps = [];
        w.ipsError = String(e && e.message || e);
      }
      if (amWizardSteps()[w.step] === 'ips') amInitIpSelector(w.availableIps, w.selectedIps, w.ipTruncated, 'wizard', w.ipSkippedNotAdvertised);
    }

    // mode: 'wizard' | 'edit'
    function amInitIpSelector(ips, selectedRef, truncated, mode, skippedNotAdvertised) {
      amIpSel = { ips: ips, selected: selectedRef, page: 1, filter: '', truncated: truncated, mode: mode, skippedNotAdvertised: !!skippedNotAdvertised };
      amRenderIpSelector();
    }

    function amRenderIpSelector() {
      var el = document.getElementById('am-ip-selector');
      if (!el || !amIpSel) return;
      var s = amIpSel;
      var advNote = s.skippedNotAdvertised ? '<div class="mb-2 text-[10px] text-yellow-400">Some binding IPs were hidden because their BGP prefix is not advertised. Advertise the prefix to map those IPs.</div>' : '';
      if (s.ips.length === 0) {
        el.innerHTML = advNote + '<div class="rounded-lg border border-cf-border p-3 text-[11px] text-cf-gray">No available IPs. Only IPs from advertised BGP prefixes with a CDN/Spectrum binding can be mapped, and IPs already bound to another address map are excluded.</div>';
        return;
      }
      var filter = (s.filter || '').toLowerCase();
      var filtered = s.ips.filter(function(x) { return !filter || x.ip.toLowerCase().indexOf(filter) !== -1 || (x.prefix_cidr || '').toLowerCase().indexOf(filter) !== -1; });
      var totalPages = Math.max(1, Math.ceil(filtered.length / AM_IP_PAGE_SIZE));
      if (s.page > totalPages) s.page = totalPages;
      var start = (s.page - 1) * AM_IP_PAGE_SIZE;
      var pageItems = filtered.slice(start, start + AM_IP_PAGE_SIZE);
      var selectedCount = Object.keys(s.selected).filter(function(k) { return s.selected[k]; }).length;

      var rows = pageItems.map(function(x) {
        var checked = s.selected[x.ip] ? ' checked' : '';
        return '<label class="flex items-center justify-between gap-2 text-xs py-1 px-2 hover:bg-cf-border/20 cursor-pointer border-b border-cf-border/40">' +
          '<span class="flex items-center gap-2"><input type="checkbox"' + checked + ' onchange="amToggleIp(\\'' + escAttr(x.ip) + '\\')" style="accent-color:#F6821F"><span style="font-family:monospace">' + escHtml(x.ip) + '</span></span>' +
          '<span class="text-[10px] text-cf-gray">' + escHtml(x.prefix_cidr || '') + ' &middot; ' + escHtml(x.service_name || '') + '</span></label>';
      }).join('');

      var pager = '<div class="flex items-center justify-between mt-2 text-[11px] text-cf-gray">' +
        '<span>' + selectedCount + ' selected &middot; ' + filtered.length + ' available</span>' +
        '<span class="flex items-center gap-2">' +
          '<button onclick="amIpSelectAllPage()" class="am-link">Select page</button>' +
          '<button onclick="amIpClearAll()" class="am-link">Clear all</button>' +
          '<button onclick="amIpPage(-1)" class="am-link"' + (s.page <= 1 ? ' disabled' : '') + '>&larr;</button>' +
          '<span>Page ' + s.page + '/' + totalPages + '</span>' +
          '<button onclick="amIpPage(1)" class="am-link"' + (s.page >= totalPages ? ' disabled' : '') + '>&rarr;</button>' +
        '</span></div>';

      var truncNote = s.truncated ? '<div class="mt-2 text-[10px] text-yellow-400">Some large bindings were not fully enumerated. Manage those addresses via the Cloudflare API.</div>' : '';

      el.innerHTML = advNote +
        '<input type="text" value="' + escAttr(s.filter || '') + '" oninput="amIpFilter(this.value)" placeholder="Filter by IP or prefix..." class="w-full px-2 py-1 mb-2 rounded border border-cf-border bg-cf-dark text-xs text-white focus:border-cf-orange focus:outline-none">' +
        '<div class="rounded-lg border border-cf-border bg-cf-dark" style="max-height:260px;overflow-y:auto">' + rows + '</div>' + pager + truncNote;
    }
    function amToggleIp(ip) { amIpSel.selected[ip] = !amIpSel.selected[ip]; amRenderIpSelector(); }
    function amIpFilter(v) { amIpSel.filter = v; amIpSel.page = 1; amRenderIpSelector(); }
    function amIpPage(delta) { amIpSel.page += delta; amRenderIpSelector(); }
    function amIpSelectAllPage() {
      var s = amIpSel;
      var filter = (s.filter || '').toLowerCase();
      var filtered = s.ips.filter(function(x) { return !filter || x.ip.toLowerCase().indexOf(filter) !== -1 || (x.prefix_cidr || '').toLowerCase().indexOf(filter) !== -1; });
      var start = (s.page - 1) * AM_IP_PAGE_SIZE;
      filtered.slice(start, start + AM_IP_PAGE_SIZE).forEach(function(x) { s.selected[x.ip] = true; });
      amRenderIpSelector();
    }
    function amIpClearAll() { amIpSel.selected = {}; if (amIpSel.mode === 'wizard' && addressMapWizard) addressMapWizard.selectedIps = amIpSel.selected; amRenderIpSelector(); }

    function amStepReview() {
      var w = addressMapWizard;
      var acctName = accountLabel(w.accountId);
      var selectedIps = Object.keys(w.selectedIps).filter(function(k) { return w.selectedIps[k]; });
      var domains = w.scope === 'zone'
        ? Object.keys(w.zoneIds).filter(function(id) { return w.zoneIds[id]; }).map(function(id) { var z = (w.zones || []).find(function(x) { return x.id === id; }); return z ? z.name : id; })
        : [];
      var rows = '';
      rows += amReviewRow('Account', escHtml(acctName));
      rows += amReviewRow('Name', escHtml(w.name || '—'));
      rows += amReviewRow('Scope', w.scope === 'zone' ? 'Zone level' : 'Account level');
      if (w.scope === 'zone') rows += amReviewRow('Domains', domains.length ? domains.map(function(d) { return escHtml(d); }).join(', ') : '—');
      rows += amReviewRow('IP addresses', selectedIps.length + ' selected');
      return '<h4 class="text-base font-semibold mb-1" style="color:var(--text-strong)">Review</h4>' +
        '<p class="text-xs text-cf-gray mb-3">Confirm the details below, then create the map.</p>' +
        '<div class="rounded-lg border border-cf-border divide-y divide-cf-border">' + rows + '</div>';
    }
    function amReviewRow(label, value) {
      return '<div class="flex justify-between gap-4 px-3 py-2 text-xs"><span class="text-cf-gray">' + label + '</span><span style="color:var(--text-primary)">' + value + '</span></div>';
    }

    function amWizardBack() {
      if (addressMapWizard.step === 0) {
        showAddressMapsListView();
        addressMapWizard = null;
        amIpSel = null;
        return;
      }
      addressMapWizard.step -= 1;
      renderWizard();
    }
    function amWizardNext() {
      var w = addressMapWizard;
      var key = amWizardSteps()[w.step];
      amWizardErr('');
      if (key === 'account' && !w.accountId) { amWizardErr('Choose an account.'); return; }
      if (key === 'name' && !(w.name || '').trim()) { amWizardErr('A name is required.'); return; }
      if (key === 'scope') {
        if (w.scope === 'zone') {
          var sel = Object.keys(w.zoneIds).filter(function(id) { return w.zoneIds[id]; });
          if (sel.length === 0) { amWizardErr('Select at least one domain for a zone-scoped map.'); return; }
        }
      }
      if (key === 'ips') {
        // sync selection reference (amIpSel.selected is the same object as w.selectedIps)
        var ipCount = Object.keys(w.selectedIps).filter(function(k) { return w.selectedIps[k]; }).length;
        if (ipCount === 0) { amWizardErr('Select at least one IP address.'); return; }
      }
      w.step += 1;
      renderWizard();
    }

    async function amWizardSubmit() {
      var w = addressMapWizard;
      var btn = document.getElementById('am-create-btn');
      if (btn) { btn.disabled = true; btn.textContent = 'Creating...'; }
      amWizardErr('');
      var selectedIps = Object.keys(w.selectedIps).filter(function(k) { return w.selectedIps[k]; });
      var zoneIds = w.scope === 'zone' ? Object.keys(w.zoneIds).filter(function(id) { return w.zoneIds[id]; }) : [];
      try {
        var resp = await fetch('/api/address-maps', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: (w.name || '').trim(), scope: w.scope, zone_ids: zoneIds,
            ips: selectedIps, enabled: true, account_id: w.accountId
          })
        });
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to create address map');
        addressMapWizard = null;
        amIpSel = null;
        showAddressMapsListView();
        amMsg('Address map created.', 'success');
        loadAddressMaps();
      } catch (e) {
        amWizardErr(String(e && e.message || e));
        if (btn) { btn.disabled = false; btn.textContent = 'Create Address Map'; }
      }
    }

    // ─── Manage a map: view + remove IPs / domains ──────────────

    var amManageCtx = null;

    function amManageMap(mapId, accountId) {
      amManageCtx = { mapId: mapId, accountId: accountId };
      showAddressMapsWizardView();
      amRenderManage();
    }

    function amCurrentManageMap() {
      if (!amManageCtx) return null;
      return addressMapsData.maps.find(function(m) { return m.id === amManageCtx.mapId && m.account_id === amManageCtx.accountId; });
    }

    function amRenderManage() {
      var m = amCurrentManageMap();
      var container = document.getElementById('address-maps-wizard-view');
      if (!m) { amManageCtx = null; showAddressMapsListView(); return; }
      var mapRef = "'" + escAttr(m.id) + "','" + escAttr(m.account_id) + "'";

      var scopeBadge = m.scope === 'account'
        ? '<span class="al-badge al-badge-blue">Account</span>'
        : (m.scope === 'zone' ? '<span class="al-badge al-badge-teal">Zone</span>' : '<span class="al-badge">Unscoped</span>');
      var enabledBadge = m.enabled ? '<span class="al-badge al-badge-green">Enabled</span>' : '<span class="al-badge al-badge-gray">Disabled</span>';
      var nameHtml = m.name ? '<span class="font-semibold" style="color:var(--text-strong)">' + escHtml(m.name) + '</span>' : '<span class="italic text-cf-gray">Unnamed</span>';

      // Domains section (zone-scoped maps).
      var domainsSection = '';
      if (m.scope === 'zone' || (m.domains && m.domains.length)) {
        var domRows = (m.domains || []).map(function(d) {
          var x = d.can_delete
            ? '<button title="Remove domain" onclick="amRemoveDomain(\\'' + escAttr(d.zone_id) + '\\')" class="am-chip-x">&times;</button>'
            : '';
          return '<span class="al-badge">' + escHtml(d.name) + ' ' + x + '</span>';
        }).join(' ') || '<span class="text-[11px] text-cf-gray italic">No domains</span>';
        domainsSection =
          '<div class="mt-3"><div class="flex items-center justify-between mb-1"><span class="text-xs font-semibold" style="color:var(--text-strong)">Domains</span>' +
          '<button onclick="amEditDomains(' + mapRef + ')" class="am-link">+ Add domains</button></div>' +
          '<div class="flex flex-wrap gap-1">' + domRows + '</div></div>';
      }

      // IPs section.
      var ips = m.ips || [];
      var ipRows = ips.map(function(ip) {
        var x = m.can_modify_ips
          ? '<button title="Remove IP" onclick="amRemoveIp(\\'' + escAttr(ip) + '\\')" class="am-chip-x">&times;</button>'
          : '';
        return '<span class="al-badge" style="font-family:monospace">' + escHtml(ip) + ' ' + x + '</span>';
      }).join(' ') || '<span class="text-[11px] text-cf-gray italic">No IPs</span>';
      var addIpsBtn = m.can_modify_ips ? '<button onclick="amEditIps(' + mapRef + ')" class="am-link">+ Add IPs</button>' : '';
      var ipsSection =
        '<div class="mt-3"><div class="flex items-center justify-between mb-1"><span class="text-xs font-semibold" style="color:var(--text-strong)">IP addresses (' + ips.length + ')</span>' + addIpsBtn + '</div>' +
        '<div class="flex flex-wrap gap-1">' + ipRows + '</div></div>';

      container.innerHTML =
        '<div class="mb-3"><button onclick="amManageBack()" class="text-xs text-cf-orange hover:underline">&larr; Back to Address Maps</button></div>' +
        '<div class="flex items-center gap-2 flex-wrap mb-1">' + nameHtml + scopeBadge + enabledBadge + '</div>' +
        '<p class="text-[11px] text-cf-gray">Add or remove the IPs and domains on this address map.</p>' +
        domainsSection + ipsSection;
    }

    function amManageBack() {
      amManageCtx = null;
      showAddressMapsListView();
    }

    async function amRemoveIp(ip) {
      if (!amManageCtx) return;
      var ctx = amManageCtx;
      // Optimistic: drop the IP chip immediately, restore it if the call fails.
      var m = amCurrentManageMap();
      var prevIps = m ? m.ips : null;
      if (m && m.ips) { m.ips = m.ips.filter(function(x) { return x !== ip; }); amRenderManage(); }
      try {
        var resp = await fetch('/api/address-maps/' + encodeURIComponent(ctx.mapId) + '/ips/' + encodeURIComponent(ip) + '?account_id=' + encodeURIComponent(ctx.accountId), { method: 'DELETE' });
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to remove IP');
        amMsg('IP removed.', 'success');
        amReconcile();
      } catch (e) {
        if (m) { m.ips = prevIps; amRenderManage(); } // roll back
        amMsg(String(e && e.message || e), 'error');
      }
    }

    async function amRemoveDomain(zoneId) {
      if (!amManageCtx) return;
      var ctx = amManageCtx;
      // Optimistic: drop the domain chip immediately, restore it if the call fails.
      var m = amCurrentManageMap();
      var prevDomains = m ? m.domains : null;
      if (m && m.domains) { m.domains = m.domains.filter(function(d) { return d.zone_id !== zoneId; }); amRenderManage(); }
      try {
        var resp = await fetch('/api/address-maps/' + encodeURIComponent(ctx.mapId) + '/zones/' + encodeURIComponent(zoneId) + '?account_id=' + encodeURIComponent(ctx.accountId), { method: 'DELETE' });
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to remove domain');
        amMsg('Domain removed.', 'success');
        amReconcile();
      } catch (e) {
        if (m) { m.domains = prevDomains; amRenderManage(); } // roll back
        amMsg(String(e && e.message || e), 'error');
      }
    }

    // ─── Edit existing maps: add IPs / add domains ──────────────

    function amEditIps(mapId, accountId) {
      var map = addressMapsData.maps.find(function(m) { return m.id === mapId && m.account_id === accountId; });
      var selected = {};
      showAddressMapsWizardView();
      document.getElementById('address-maps-wizard-view').innerHTML =
        '<div class="mb-3"><button onclick="amCancelEdit()" class="text-xs text-cf-orange hover:underline">&larr; Back to Address Maps</button></div>' +
        '<h4 class="text-base font-semibold mb-1" style="color:var(--text-strong)">Add IPs to ' + escHtml(map ? (map.name || 'address map') : 'address map') + '</h4>' +
        '<p class="text-[11px] text-cf-gray mb-3">Select additional addresses to add to this map.</p>' +
        '<div id="am-ip-selector">' + AM_SPINNER + '</div>' +
        '<div id="am-wizard-error" class="text-[11px] text-red-400 mt-3 hidden"></div>' +
        '<div class="flex justify-between gap-2 mt-4 pt-3 border-t border-cf-border">' +
          '<button onclick="amCancelEdit()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>' +
          '<button id="am-edit-ips-btn" onclick="amSubmitEditIps(\\'' + escAttr(mapId) + '\\',\\'' + escAttr(accountId) + '\\')" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Add selected IPs</button>' +
        '</div>';
      amEditIpSelected = selected;
      amLoadEditIps(accountId, selected);
    }
    var amEditIpSelected = {};
    async function amLoadEditIps(accountId, selected) {
      try {
        var resp = await fetch('/api/address-maps/available-ips?account_id=' + encodeURIComponent(accountId));
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load available IPs');
        amInitIpSelector(data.ips || [], selected, !!data.truncated, 'edit', !!data.skipped_not_advertised);
      } catch (e) {
        var el = document.getElementById('am-ip-selector');
        if (el) el.innerHTML = '<div class="text-[11px] text-red-400">' + escHtml(String(e && e.message || e)) + '</div>';
      }
    }
    async function amSubmitEditIps(mapId, accountId) {
      var selected = Object.keys(amEditIpSelected).filter(function(k) { return amEditIpSelected[k]; });
      if (selected.length === 0) { amWizardErr('Select at least one IP.'); return; }
      var btn = document.getElementById('am-edit-ips-btn');
      if (btn) { btn.disabled = true; btn.textContent = 'Adding...'; }
      var errors = [];
      for (var i = 0; i < selected.length; i++) {
        try {
          var resp = await fetch('/api/address-maps/' + encodeURIComponent(mapId) + '/ips', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ip: selected[i], account_id: accountId })
          });
          var data = await resp.json();
          if (!resp.ok || data.error) throw new Error(data.error || 'Failed');
        } catch (e) { errors.push(selected[i] + ': ' + String(e && e.message || e)); }
      }
      await amReloadThenManageOrList();
      if (errors.length) amMsg('Added with ' + errors.length + ' error(s): ' + errors[0], 'error');
      else amMsg(selected.length + ' IP(s) added.', 'success');
    }

    function amEditDomains(mapId, accountId) {
      var map = addressMapsData.maps.find(function(m) { return m.id === mapId && m.account_id === accountId; });
      amEditDomainState = { mapId: mapId, accountId: accountId, zones: null, zonesError: '', zoneIds: {}, filter: '', existing: {} };
      if (map) (map.domains || []).forEach(function(d) { amEditDomainState.existing[d.zone_id] = true; });
      showAddressMapsWizardView();
      amRenderEditDomains();
      amLoadEditDomainZones();
    }
    var amEditDomainState = null;
    async function amLoadEditDomainZones() {
      var st = amEditDomainState;
      try {
        var resp = await fetch('/api/zones?account_id=' + encodeURIComponent(st.accountId));
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load domains');
        st.zones = data.zones || [];
      } catch (e) { st.zones = []; st.zonesError = String(e && e.message || e); }
      amRenderEditDomains();
    }
    function amRenderEditDomains() {
      var st = amEditDomainState;
      var picker;
      if (st.zones === null) picker = '<div class="text-[11px] text-cf-gray py-2">' + (st.zonesError ? escHtml(st.zonesError) : 'Loading domains...') + '</div>';
      else if (st.zones.length === 0) picker = '<div class="text-[11px] text-yellow-400 py-2">No zones found (or token lacks Zone: Read).</div>';
      else {
        var filter = (st.filter || '').toLowerCase();
        var rows = st.zones.filter(function(z) { return !filter || z.name.toLowerCase().indexOf(filter) !== -1; }).slice(0, 200).map(function(z) {
          var already = st.existing[z.id];
          var checked = st.zoneIds[z.id] ? ' checked' : '';
          var dis = already ? ' disabled' : '';
          var tag = already ? ' <span class="text-[10px] text-cf-gray">(already added)</span>' : '';
          return '<label class="flex items-center gap-2 text-xs py-1 px-2 hover:bg-cf-border/20 cursor-pointer"><input type="checkbox"' + checked + dis + ' onchange="amEditDomainToggle(\\'' + escAttr(z.id) + '\\')" style="accent-color:#F6821F"><span>' + escHtml(z.name) + tag + '</span></label>';
        }).join('');
        picker = '<input type="text" value="' + escAttr(st.filter || '') + '" oninput="amEditDomainState.filter=this.value; amRenderEditDomains()" placeholder="Filter domains..." class="w-full px-2 py-1 mb-1 rounded border border-cf-border bg-cf-dark text-xs text-white focus:border-cf-orange focus:outline-none"><div class="rounded-lg border border-cf-border bg-cf-dark" style="max-height:240px;overflow-y:auto">' + rows + '</div>';
      }
      document.getElementById('address-maps-wizard-view').innerHTML =
        '<div class="mb-3"><button onclick="amCancelEdit()" class="text-xs text-cf-orange hover:underline">&larr; Back to Address Maps</button></div>' +
        '<h4 class="text-base font-semibold mb-1" style="color:var(--text-strong)">Add domains</h4>' +
        '<p class="text-[11px] text-cf-gray mb-3">Select domains (zones) to add to this map.</p>' + picker +
        '<div id="am-wizard-error" class="text-[11px] text-red-400 mt-3 hidden"></div>' +
        '<div class="flex justify-between gap-2 mt-4 pt-3 border-t border-cf-border">' +
          '<button onclick="amCancelEdit()" class="px-3 py-1.5 border border-cf-border text-cf-gray text-xs font-medium rounded-lg hover:border-cf-orange hover:text-cf-orange transition">Cancel</button>' +
          '<button id="am-edit-dom-btn" onclick="amSubmitEditDomains()" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">Add selected domains</button>' +
        '</div>';
    }
    function amEditDomainToggle(id) { amEditDomainState.zoneIds[id] = !amEditDomainState.zoneIds[id]; amRenderEditDomains(); }
    async function amSubmitEditDomains() {
      var st = amEditDomainState;
      var selected = Object.keys(st.zoneIds).filter(function(id) { return st.zoneIds[id]; });
      if (selected.length === 0) { amWizardErr('Select at least one domain.'); return; }
      var btn = document.getElementById('am-edit-dom-btn');
      if (btn) { btn.disabled = true; btn.textContent = 'Adding...'; }
      var errors = [];
      for (var i = 0; i < selected.length; i++) {
        try {
          var resp = await fetch('/api/address-maps/' + encodeURIComponent(st.mapId) + '/zones', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ zone_id: selected[i], account_id: st.accountId })
          });
          var data = await resp.json();
          if (!resp.ok || data.error) throw new Error(data.error || 'Failed');
        } catch (e) { errors.push(String(e && e.message || e)); }
      }
      amEditDomainState = null;
      await amReloadThenManageOrList();
      if (errors.length) amMsg('Added with ' + errors.length + ' error(s): ' + errors[0], 'error');
      else amMsg(selected.length + ' domain(s) added.', 'success');
    }

    function amCancelEdit() {
      amIpSel = null;
      amEditDomainState = null;
      if (amManageCtx) amRenderManage();
      else showAddressMapsListView();
    }

    // Refresh address-map data, then return to the Manage view (if open) or the list.
    async function amReloadThenManageOrList() {
      amIpSel = null;
      await loadAddressMaps();
      if (amManageCtx) amRenderManage();
      else showAddressMapsListView();
    }

    // ─── Child Prefix Modal ─────────────────────────────────────

    // Maximum number of child prefixes a single "fill aggregate" action may
    // create. Guards against runaway counts (e.g. an IPv6 /32 → /48 would be
    // 65,536 blocks). Tunable.
    var MAX_BULK_CHILD_CREATE = 256;

    // Compute every free aligned /maskLen block within the parent aggregate that
    // does not overlap an existing child BGP prefix. Returns an ascending array
    // of block network-start BigInts. The parent-level BGP prefix (cidr equal to
    // the parent) is ignored, matching the single-create behavior.
    function computeFreeChildBlocks(parsed, maskLen) {
      var totalBits = parsed.v6 ? 128 : 32;
      var blockSize = BigInt(1) << BigInt(totalBits - maskLen);
      var parentSize = BigInt(1) << BigInt(totalBits - parsed.maskLen);
      var parentEnd = parsed.network + parentSize;

      var existingBgp = (childData[childPrefixModalContext.rowKey] && childData[childPrefixModalContext.rowKey].bgp_prefixes) || [];
      var children = [];
      for (var i = 0; i < existingBgp.length; i++) {
        if (existingBgp[i].cidr === childPrefixModalContext.parentCidr) continue;
        var bp = parseCIDR(existingBgp[i].cidr);
        if (bp) children.push(bp);
      }
      children.sort(function(a, b) { return a.network < b.network ? -1 : a.network > b.network ? 1 : 0; });

      var blocks = [];
      var candidate = parsed.network;
      while (candidate + blockSize <= parentEnd) {
        // Advance the candidate past any existing child that overlaps it.
        var overlapped = false;
        for (var c = 0; c < children.length; c++) {
          var cStart = children[c].network;
          var cEnd = cStart + (BigInt(1) << BigInt(totalBits - children[c].maskLen));
          if (candidate < cEnd && candidate + blockSize > cStart) {
            // Jump to the next block boundary at or after the child's end.
            candidate = cEnd;
            var remainder = candidate % blockSize;
            if (remainder !== BigInt(0)) candidate = candidate + (blockSize - remainder);
            overlapped = true;
            break;
          }
        }
        if (overlapped) continue;
        blocks.push(candidate);
        candidate = candidate + blockSize;
      }
      return blocks;
    }

    // Auto-fill the child prefix IP field with the next available aligned IP
    function autoFillChildPrefixIp() {
      if (!childPrefixModalContext) return;
      var parsed = parseCIDR(childPrefixModalContext.parentCidr);
      if (!parsed) return;

      var maskLen = parseInt(document.getElementById('child-prefix-mask').value, 10);
      if (isNaN(maskLen)) return;

      var blocks = computeFreeChildBlocks(parsed, maskLen);

      var ipInput = document.getElementById('child-prefix-ip');
      var errEl = document.getElementById('child-prefix-error');
      var submitBtn = document.getElementById('child-prefix-submit-btn');

      if (blocks.length > 0) {
        ipInput.value = ipToString(blocks[0], parsed.v6);
        errEl.classList.add('hidden');
        submitBtn.disabled = false;
      } else {
        ipInput.value = '';
        errEl.textContent = 'No space available for a /' + maskLen + ' child prefix';
        errEl.classList.remove('hidden');
        submitBtn.disabled = true;
      }
    }

    // Mask dropdown change: refresh the single auto-fill IP and, when in
    // fill-aggregate mode, the free-block count/button state.
    function onChildPrefixMaskChange() {
      if (document.getElementById('child-prefix-fill-max').checked) {
        updateChildPrefixFillState();
      } else {
        autoFillChildPrefixIp();
      }
    }

    // Toggle between single-create and fill-aggregate modes.
    function onChildPrefixFillMaxToggle() {
      var fillMax = document.getElementById('child-prefix-fill-max').checked;
      var ipInput = document.getElementById('child-prefix-ip');
      var countEl = document.getElementById('child-prefix-fill-count');
      var submitBtn = document.getElementById('child-prefix-submit-btn');
      if (fillMax) {
        ipInput.disabled = true;
        countEl.classList.remove('hidden');
        updateChildPrefixFillState();
      } else {
        ipInput.disabled = false;
        countEl.classList.add('hidden');
        submitBtn.textContent = 'Create Child Prefix';
        autoFillChildPrefixIp();
      }
    }

    // Recompute the number of child prefixes that would be created in
    // fill-aggregate mode and update the count preview + submit button.
    function updateChildPrefixFillState() {
      if (!childPrefixModalContext) return;
      var parsed = parseCIDR(childPrefixModalContext.parentCidr);
      if (!parsed) return;
      var maskLen = parseInt(document.getElementById('child-prefix-mask').value, 10);
      if (isNaN(maskLen)) return;

      var count = computeFreeChildBlocks(parsed, maskLen).length;
      var countEl = document.getElementById('child-prefix-fill-count');
      var errEl = document.getElementById('child-prefix-error');
      var submitBtn = document.getElementById('child-prefix-submit-btn');
      errEl.classList.add('hidden');

      if (count === 0) {
        countEl.textContent = 'No free space available for /' + maskLen + ' prefixes';
        submitBtn.disabled = true;
        submitBtn.textContent = 'Create Max';
      } else if (count > MAX_BULK_CHILD_CREATE) {
        countEl.textContent = 'Too many (' + count + ') /' + maskLen + ' prefixes — choose a larger mask (limit ' + MAX_BULK_CHILD_CREATE + ')';
        submitBtn.disabled = true;
        submitBtn.textContent = 'Create Max';
      } else {
        countEl.textContent = 'Will create ' + count + ' /' + maskLen + ' prefix' + (count === 1 ? '' : 'es') + ' in free space';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create ' + count + ' Prefix' + (count === 1 ? '' : 'es');
      }
    }

    async function openChildPrefixModal(rowKey, parentCidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      childPrefixModalContext = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, parentCidr: parentCidr };
      var parsed = parseCIDR(parentCidr);
      if (!parsed) return;

      // Set parent prefix label
      document.getElementById('child-prefix-modal-parent').textContent = 'Parent: ' + parentCidr;

      // Populate mask dropdown (parent mask + 1 through /24 for IPv4, /48 for IPv6)
      var maskSel = document.getElementById('child-prefix-mask');
      var minMask = parsed.maskLen + 1;
      var maxMask = parsed.v6 ? 48 : 24;
      var html = '';
      for (var m = minMask; m <= maxMask; m++) {
        html += '<option value="' + m + '"' + (m === minMask ? ' selected' : '') + '>/' + m + '</option>';
      }
      maskSel.innerHTML = html;

      // Clear error and reset button
      document.getElementById('child-prefix-error').classList.add('hidden');
      document.getElementById('child-prefix-submit-btn').disabled = false;
      document.getElementById('child-prefix-submit-btn').textContent = 'Create Child Prefix';

      // Reset fill-aggregate mode to off and re-enable all inputs (they may have
      // been disabled by a prior default-binding requirement block).
      document.getElementById('child-prefix-fill-max').checked = false;
      document.getElementById('child-prefix-fill-max').disabled = false;
      document.getElementById('child-prefix-ip').disabled = false;
      document.getElementById('child-prefix-mask').disabled = false;
      document.getElementById('child-prefix-fill-count').classList.add('hidden');

      document.getElementById('child-prefix-modal').classList.remove('hidden');

      // Cloudflare requires a default edge service binding before any BGP child
      // prefix can be created. Make sure we know the binding state (the row may
      // not have been expanded), then block the form with clear guidance rather
      // than letting the create fail with "incomplete_bgp_deployment".
      await ensureChildData(rowKey);
      if (!childPrefixModalContext || childPrefixModalContext.rowKey !== rowKey) return;
      if (hasDefaultBinding(rowKey, parentCidr) === false) {
        showChildPrefixBindingRequirement(rowKey, parentCidr);
        return;
      }

      // Auto-fill IP with next available address for the selected mask
      autoFillChildPrefixIp();
    }

    // Block the Add Child Prefix form and point the user at the prerequisite:
    // a default edge service binding covering the full parent prefix.
    function showChildPrefixBindingRequirement(rowKey, parentCidr) {
      document.getElementById('child-prefix-ip').disabled = true;
      document.getElementById('child-prefix-mask').disabled = true;
      document.getElementById('child-prefix-fill-max').disabled = true;
      document.getElementById('child-prefix-submit-btn').disabled = true;
      var errEl = document.getElementById('child-prefix-error');
      errEl.innerHTML = '<strong>A default service binding is required first.</strong> ' +
        'Cloudflare won\\'t create BGP child prefixes until this prefix has a default edge service binding covering its full range. ' +
        '<a href="#" onclick="event.preventDefault();closeChildPrefixModal();openBindingModal(\\'' + escAttr(rowKey) + '\\',\\'' + escAttr(parentCidr) + '\\')" style="color:#F6821F;font-weight:600">Add service binding now</a>';
      errEl.classList.remove('hidden');
    }

    function closeChildPrefixModal() {
      document.getElementById('child-prefix-modal').classList.add('hidden');
      childPrefixModalContext = null;
    }

    function validateChildPrefix() {
      if (!childPrefixModalContext) return null;
      var parentCidr = childPrefixModalContext.parentCidr;
      var rowKey = childPrefixModalContext.rowKey;
      var parentParsed = parseCIDR(parentCidr);
      if (!parentParsed) return 'Invalid parent prefix';

      var ip = document.getElementById('child-prefix-ip').value.trim();
      var mask = document.getElementById('child-prefix-mask').value;
      if (!ip) return 'IP address is required';

      var childCidr = ip + '/' + mask;
      var childParsed = parseCIDR(childCidr);
      if (!childParsed) return 'Invalid IP address';

      // Check address family matches
      if (childParsed.v6 !== parentParsed.v6) return 'Address family mismatch (IPv4 vs IPv6)';

      // Check containment
      if (!cidrContains(parentParsed, childParsed)) return 'CIDR ' + childCidr + ' is not within parent prefix ' + parentCidr;

      // Check overlap with existing BGP child prefixes (skip the parent prefix itself)
      var existingBgp = (childData[rowKey] && childData[rowKey].bgp_prefixes) || [];
      for (var i = 0; i < existingBgp.length; i++) {
        if (existingBgp[i].cidr === parentCidr) continue;
        var existing = parseCIDR(existingBgp[i].cidr);
        if (existing && cidrOverlaps(childParsed, existing)) {
          return 'CIDR ' + childCidr + ' overlaps existing child prefix ' + existingBgp[i].cidr;
        }
      }

      return null; // valid
    }

    async function submitChildPrefix() {
      if (!childPrefixModalContext) return;

      if (document.getElementById('child-prefix-fill-max').checked) {
        return submitChildPrefixFillMax();
      }

      var validationError = validateChildPrefix();
      if (validationError) {
        var errEl = document.getElementById('child-prefix-error');
        errEl.textContent = validationError;
        errEl.classList.remove('hidden');
        return;
      }

      var byoipError = checkByoipLimit(childPrefixModalContext.accountId, 1);
      if (byoipError) {
        var byoipErrEl = document.getElementById('child-prefix-error');
        byoipErrEl.textContent = byoipError;
        byoipErrEl.classList.remove('hidden');
        return;
      }

      var ip = document.getElementById('child-prefix-ip').value.trim();
      var mask = document.getElementById('child-prefix-mask').value;
      var cidr = ip + '/' + mask;
      var prefixId = childPrefixModalContext.prefixId;

      // Disable button and show loading
      var btn = document.getElementById('child-prefix-submit-btn');
      btn.disabled = true;
      btn.textContent = 'Creating...';
      document.getElementById('child-prefix-error').classList.add('hidden');

      try {
        var resp = await fetch('/api/prefixes/' + prefixId + '/bgp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cidr: cidr, account_id: childPrefixModalContext.accountId })
        });
        var data = await resp.json();
        if (data.ok) {
          var refreshKey = childPrefixModalContext.rowKey;
          closeChildPrefixModal();
          // Refresh the child data for this prefix
          delete childData[refreshKey];
          expandedRows[refreshKey] = false;
          setTimeout(function() { toggleRow(refreshKey); }, 100);
          refreshActivityLog();
        } else {
          var errEl = document.getElementById('child-prefix-error');
          errEl.textContent = data.error || 'Failed to create child prefix';
          errEl.classList.remove('hidden');
        }
      } catch (e) {
        var errEl = document.getElementById('child-prefix-error');
        errEl.textContent = 'Request failed: ' + e;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Create Child Prefix';
      }
    }

    // Fill the parent aggregate with the maximum number of /maskLen child
    // prefixes in free space. The Cloudflare API has no bulk create endpoint,
    // so each prefix is created sequentially; failures are collected and
    // reported but do not abort the remaining creates.
    async function submitChildPrefixFillMax() {
      var parsed = parseCIDR(childPrefixModalContext.parentCidr);
      if (!parsed) return;
      var maskLen = parseInt(document.getElementById('child-prefix-mask').value, 10);
      if (isNaN(maskLen)) return;

      var errEl = document.getElementById('child-prefix-error');
      var countEl = document.getElementById('child-prefix-fill-count');
      var btn = document.getElementById('child-prefix-submit-btn');

      var blocks = computeFreeChildBlocks(parsed, maskLen);
      if (blocks.length === 0) {
        errEl.textContent = 'No free space available for /' + maskLen + ' prefixes';
        errEl.classList.remove('hidden');
        return;
      }
      if (blocks.length > MAX_BULK_CHILD_CREATE) {
        errEl.textContent = 'Too many (' + blocks.length + ') prefixes — choose a larger mask (limit ' + MAX_BULK_CHILD_CREATE + ')';
        errEl.classList.remove('hidden');
        return;
      }

      var byoipError = checkByoipLimit(childPrefixModalContext.accountId, blocks.length);
      if (byoipError) {
        errEl.textContent = byoipError;
        errEl.classList.remove('hidden');
        return;
      }

      var cidrs = blocks.map(function(b) { return ipToString(b, parsed.v6) + '/' + maskLen; });
      var prefixId = childPrefixModalContext.prefixId;
      var accountId = childPrefixModalContext.accountId;

      btn.disabled = true;
      document.getElementById('child-prefix-fill-max').disabled = true;
      errEl.classList.add('hidden');

      var created = 0;
      var failures = [];
      for (var i = 0; i < cidrs.length; i++) {
        btn.textContent = 'Creating ' + (i + 1) + ' of ' + cidrs.length + '...';
        try {
          var resp = await fetch('/api/prefixes/' + prefixId + '/bgp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cidr: cidrs[i], account_id: accountId })
          });
          var data = await resp.json();
          if (data.ok) created++;
          else failures.push({ cidr: cidrs[i], error: data.error || 'Failed' });
        } catch (e) {
          failures.push({ cidr: cidrs[i], error: String(e) });
        }
      }

      document.getElementById('child-prefix-fill-max').disabled = false;
      refreshActivityLog();

      if (failures.length === 0) {
        closeChildPrefixModal();
        delete childData[childPrefixModalContext.rowKey];
        var refreshKey = childPrefixModalContext.rowKey;
        expandedRows[refreshKey] = false;
        setTimeout(function() { toggleRow(refreshKey); }, 100);
      } else {
        // Keep the modal open and report what succeeded vs failed.
        countEl.classList.add('hidden');
        errEl.innerHTML = 'Created ' + created + ' of ' + cidrs.length + '. Failed: ' +
          failures.map(function(f) { return escHtml(f.cidr) + ' (' + escHtml(f.error) + ')'; }).join(', ');
        errEl.classList.remove('hidden');
        // Refresh cached child data so a retry reflects the prefixes already made.
        delete childData[childPrefixModalContext.rowKey];
        await ensureChildData(childPrefixModalContext.rowKey);
        btn.disabled = false;
        updateChildPrefixFillState();
      }
    }

    // ─── Service Classification Helpers ──────────────────────────
    function isMagicTransit(serviceName) {
      return serviceName && serviceName.toLowerCase().indexOf('magic') !== -1;
    }

    function isEgress(serviceName) {
      return serviceName && serviceName.toLowerCase().indexOf('egress') !== -1;
    }

    function isCdnOrSpectrum(serviceName) {
      if (!serviceName) return false;
      var lower = serviceName.toLowerCase();
      return (lower.indexOf('cdn') !== -1 && !isEgress(lower)) || lower.indexOf('spectrum') !== -1;
    }

    function getSelectedServiceName() {
      var svcSel = document.getElementById('binding-service');
      if (!svcSel || !svcSel.value) return '';
      var opt = svcSel.options[svcSel.selectedIndex];
      return opt ? opt.textContent : '';
    }

    // Check if Magic Transit is already bound at the parent prefix length
    function hasMagicTransitAtParentLength(existingBindings, parentMaskLen) {
      for (var i = 0; i < existingBindings.length; i++) {
        var bp = parseCIDR(existingBindings[i].cidr);
        if (bp && bp.maskLen === parentMaskLen && isMagicTransit(existingBindings[i].service_name)) {
          return true;
        }
      }
      return false;
    }

    // Filter which services are available based on existing bindings
    function getAvailableServices(allServices, existingBindings, parentMaskLen) {
      var hasMT = hasMagicTransitAtParentLength(existingBindings, parentMaskLen);

      return allServices.filter(function(s) {
        // If Magic Transit is bound at the parent length, it acts as the parent binding.
        // Only CDN and Spectrum can be added (as more-specific sub-bindings)
        if (hasMT && isMagicTransit(s.name)) return false;

        return true;
      });
    }

    function rebuildMaskDropdown() {
      if (!bindingModalContext) return;
      var parsed = parseCIDR(bindingModalContext.parentCidr);
      if (!parsed) return;
      var maskSel = document.getElementById('binding-mask');
      var existingBindings = (childData[bindingModalContext.rowKey] && childData[bindingModalContext.rowKey].bindings) || [];
      var isFirst = existingBindings.length === 0;

      // CDN and Spectrum can bind down to /32 (IPv4) or /128 (IPv6)
      var maxMask = parsed.v6 ? 128 : 32;

      // Determine the starting mask length based on the selected service
      var serviceName = getSelectedServiceName();
      var minMask = parsed.maskLen;

      if (!isFirst) {
        var hasMT = hasMagicTransitAtParentLength(existingBindings, parsed.maskLen);
        if (hasMT && isCdnOrSpectrum(serviceName)) {
          // If Magic Transit is at parent length, CDN/Spectrum must be more specific
          minMask = parsed.maskLen + 1;
        }
        if (isMagicTransit(serviceName)) {
          // Magic Transit bindings must be more specific than parent when bindings exist
          minMask = parsed.maskLen + 1;
        }
      }

      var prevVal = maskSel.value;
      // Default to most specific mask (/128 for IPv6, /32 for IPv4) when no previous selection
      var targetVal = prevVal || String(maxMask);
      var html = '';
      for (var m = minMask; m <= maxMask; m++) {
        html += '<option value="' + m + '"' + (String(m) === targetVal ? ' selected' : '') + '>/' + m + '</option>';
      }
      maskSel.innerHTML = html;
      // If target selection is out of range, fall back to most specific available
      if (!maskSel.value && maskSel.options.length > 0) {
        maskSel.value = String(maxMask);
      }

      // Auto-fill next available IP for the selected mask length
      autoFillBindingIp();
    }

    async function openBindingModal(rowKey, parentCidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      var modalContext = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, parentCidr: parentCidr };
      bindingModalContext = modalContext;
      var parsed = parseCIDR(parentCidr);
      if (!parsed) return;

      // Set prefix label
      document.getElementById('binding-modal-prefix').textContent = 'Prefix: ' + parentCidr;

      // Pre-fill IP with parent network address
      document.getElementById('binding-ip').value = ipToString(parsed.network, parsed.v6);

      // Clear validation
      document.getElementById('binding-validation').classList.add('hidden');
      document.getElementById('binding-error').classList.add('hidden');
      document.getElementById('binding-submit-btn').disabled = false;

      // Load services into dropdown
      var svcSel = document.getElementById('binding-service');
      svcSel.innerHTML = '<option value="">Loading services...</option>';
      svcSel.onchange = function() { rebuildMaskDropdown(); };
      document.getElementById('binding-mask').onchange = function() { autoFillBindingIp(); };
      document.getElementById('binding-modal').classList.remove('hidden');

      var loaded = await loadServices(modalContext.accountId);
      if (bindingModalContext !== modalContext || document.getElementById('binding-modal').classList.contains('hidden')) return;
      var allServicesList = loaded.services || [];
      var entitlements = loaded.entitlements || emptyEntitlements();
      var existingBindings = (childData[rowKey] && childData[rowKey].bindings) || [];
      var available = getAvailableServices(allServicesList, existingBindings, parsed.maskLen);
      var isFirstBinding = existingBindings.length === 0;

      if (available.length === 0) {
        svcSel.innerHTML = '<option value="">No eligible services</option>';
      } else {
        // On the first (parent) binding, default to Magic Transit when available,
        // then Spectrum, then CDN, so the parent binding keeps the most layered-
        // service-binding flexibility. For sub-bindings keep natural order.
        var defaultId = isFirstBinding ? pickDefaultServiceId(available) : null;
        svcSel.innerHTML = available.map(function(s) {
          var sel = (defaultId && s.id === defaultId) ? ' selected' : '';
          return '<option value="' + escAttr(s.id) + '"' + sel + '>' + escHtml(s.name) + '</option>';
        }).join('');
      }

      // Build initial mask dropdown based on the default-selected service
      rebuildMaskDropdown();

      // Layered Service Bindings guidance — shown only for the first (parent)
      // binding, where the parent-binding choice determines future flexibility.
      updateBindingMtTip(isFirstBinding, entitlements);

      // If this is the first binding, lock CIDR to match parent prefix
      var maskSel = document.getElementById('binding-mask');
      if (isFirstBinding) {
        document.getElementById('binding-ip').value = ipToString(parsed.network, parsed.v6);
        maskSel.value = String(parsed.maskLen);
        document.getElementById('binding-ip').disabled = true;
        maskSel.disabled = true;
        var valEl = document.getElementById('binding-validation');
        valEl.innerHTML = '<span class="text-red-500">First binding must cover the entire prefix (' + escHtml(parentCidr) + ').</span>';
        valEl.classList.remove('hidden');
      } else {
        document.getElementById('binding-ip').disabled = false;
        maskSel.disabled = false;
      }
    }

    // Service name classifiers used for default-selection priority.
    function isSpectrum(name) { return !!name && name.toLowerCase().indexOf('spectrum') !== -1; }
    function isCdn(name) {
      if (!name) return false;
      var l = name.toLowerCase();
      return l.indexOf('cdn') !== -1 && l.indexOf('egress') === -1;
    }

    // Pick the preferred default service id from the available list, in priority
    // order Magic Transit > Spectrum > CDN, falling back to the first available.
    function pickDefaultServiceId(available) {
      var preds = [isMagicTransit, isSpectrum, isCdn];
      for (var p = 0; p < preds.length; p++) {
        for (var i = 0; i < available.length; i++) {
          if (preds[p](available[i].name)) return available[i].id;
        }
      }
      return available.length ? available[0].id : null;
    }

    // Show/hide the Layered Service Bindings tip in the binding modal. Only shown
    // on the first (parent) binding. When Magic Transit is not entitled we still
    // explain the recommendation and that it is a gated add-on.
    function updateBindingMtTip(isFirstBinding, entitlements) {
      var tip = document.getElementById('binding-mt-tip');
      if (!tip) return;
      if (!isFirstBinding) { tip.classList.add('hidden'); tip.innerHTML = ''; return; }
      var mtEntitled = entitlements && entitlements.magic_transit;
      var msg = '<strong>Tip:</strong> Using <strong>Magic Transit</strong> as the parent binding offers the most flexibility — ' +
        'it is required if you ever want <strong>Layered Service Bindings</strong> (adding more-specific CDN/Spectrum bindings under this prefix later). ' +
        'Choose another service only if you will never need layered bindings.';
      if (!mtEntitled) {
        msg += ' <span class="text-yellow-500">Magic Transit is a gated add-on not currently enabled on this account — contact your Cloudflare account team to enable it.</span>';
      }
      tip.innerHTML = msg;
      tip.classList.remove('hidden');
    }

    function closeBindingModal() {
      document.getElementById('binding-modal').classList.add('hidden');
      bindingModalContext = null;
    }

    function validateBinding() {
      if (!bindingModalContext) return null;
      var parentCidr = bindingModalContext.parentCidr;
      var prefixId = bindingModalContext.prefixId;
      var parentParsed = parseCIDR(parentCidr);
      if (!parentParsed) return 'Invalid parent prefix';

      var ip = document.getElementById('binding-ip').value.trim();
      var mask = document.getElementById('binding-mask').value;
      if (!ip) return 'IP address is required';

      var childCidr = ip + '/' + mask;
      var childParsed = parseCIDR(childCidr);
      if (!childParsed) return 'Invalid IP address';

      var selectedService = getSelectedServiceName();

      // Check address family matches
      if (childParsed.v6 !== parentParsed.v6) return 'Address family mismatch (IPv4 vs IPv6)';

      // Check containment within parent prefix
      if (!cidrContains(parentParsed, childParsed)) return 'CIDR ' + childCidr + ' is not within parent prefix ' + parentCidr;

      // Collect all existing bindings (parent prefix bindings)
      var existingBindings = (childData[bindingModalContext.rowKey] && childData[bindingModalContext.rowKey].bindings) || [];

      // Egress can only be bound if no other binding exists at the same CIDR length
      if (isEgress(selectedService)) {
        for (var e = 0; e < existingBindings.length; e++) {
          var eb = parseCIDR(existingBindings[e].cidr);
          if (eb && eb.maskLen === childParsed.maskLen && eb.network === childParsed.network) {
            return 'Egress cannot be bound — another service (' + existingBindings[e].service_name + ') is already bound to ' + existingBindings[e].cidr;
          }
        }
      }

      // If Magic Transit is bound at the parent length, CDN/Spectrum must use a longer prefix
      if (hasMagicTransitAtParentLength(existingBindings, parentParsed.maskLen)) {
        if (isCdnOrSpectrum(selectedService) && childParsed.maskLen === parentParsed.maskLen) {
          return 'When Magic Transit is bound at the parent prefix length, CDN/Spectrum must use a more specific (longer) prefix';
        }
      }

      for (var i = 0; i < existingBindings.length; i++) {
        var existing = parseCIDR(existingBindings[i].cidr);
        if (!existing) continue;

        // Check for same-service at same CIDR length
        if (existing.maskLen === childParsed.maskLen &&
            existing.network === childParsed.network &&
            existingBindings[i].service_name === selectedService) {
          return selectedService + ' is already bound to ' + existingBindings[i].cidr;
        }

        // Check for overlapping bindings (skip the parent-level Magic Transit binding
        // since CDN/Spectrum sub-bindings are expected to be within it)
        if (isMagicTransit(existingBindings[i].service_name) &&
            existing.maskLen === parentParsed.maskLen &&
            isCdnOrSpectrum(selectedService)) {
          // This overlap is expected - CDN/Spectrum within a Magic Transit parent
          continue;
        }

        if (cidrOverlaps(childParsed, existing)) {
          return 'CIDR ' + childCidr + ' overlaps existing binding ' + existingBindings[i].cidr + ' (' + existingBindings[i].service_name + ')';
        }
      }

      return null; // valid
    }

    async function submitBinding() {
      if (!bindingModalContext) return;
      var serviceId = document.getElementById('binding-service').value;
      if (!serviceId) {
        var errEl = document.getElementById('binding-error');
        errEl.textContent = 'Please select a service';
        errEl.classList.remove('hidden');
        return;
      }

      var validationError = validateBinding();
      if (validationError) {
        var errEl = document.getElementById('binding-error');
        errEl.textContent = validationError;
        errEl.classList.remove('hidden');
        return;
      }

      var ip = document.getElementById('binding-ip').value.trim();
      var mask = document.getElementById('binding-mask').value;
      var cidr = ip + '/' + mask;
      var prefixId = bindingModalContext.prefixId;

      // Disable button and show loading
      var btn = document.getElementById('binding-submit-btn');
      btn.disabled = true;
      btn.textContent = 'Creating...';
      document.getElementById('binding-error').classList.add('hidden');

      try {
        var resp = await fetch('/api/prefixes/' + prefixId + '/bindings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cidr: cidr, service_id: serviceId, account_id: bindingModalContext.accountId })
        });
        var data = await resp.json();
        if (data.ok) {
          var refreshKey = bindingModalContext.rowKey;
          closeBindingModal();
          // Refresh the child data for this prefix
          delete childData[refreshKey];
          expandedRows[refreshKey] = false;
          setTimeout(function() { toggleRow(refreshKey); }, 100);
          refreshActivityLog();
        } else {
          var errEl = document.getElementById('binding-error');
          errEl.textContent = data.error || 'Failed to create binding';
          errEl.classList.remove('hidden');
        }
      } catch (e) {
        var errEl = document.getElementById('binding-error');
        errEl.textContent = 'Request failed: ' + e;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Create Binding';
      }
    }

    // ─── Delete Service Binding ──────────────────────────────────
    var pendingDeleteBinding = null;

    function confirmDeleteBinding(rowKey, bindingId, serviceName, cidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      pendingDeleteBinding = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, bindingId: bindingId, serviceName: serviceName, cidr: cidr };
      document.getElementById('delete-binding-message').innerHTML =
        'Are you sure you want to delete the service binding <strong>' + escHtml(serviceName) + '</strong> for <strong class="font-mono">' + escHtml(cidr) + '</strong>?';
      document.getElementById('delete-binding-btn').disabled = false;
      document.getElementById('delete-binding-btn').textContent = 'Delete';
      clearInlineMsg('delete-binding-error');
      document.getElementById('delete-binding-modal').classList.remove('hidden');
    }

    function closeDeleteBindingModal() {
      document.getElementById('delete-binding-modal').classList.add('hidden');
      pendingDeleteBinding = null;
    }

    async function executeDeleteBinding() {
      if (!pendingDeleteBinding) return;
      var d = pendingDeleteBinding;
      var btn = document.getElementById('delete-binding-btn');
      btn.disabled = true;
      btn.textContent = 'Deleting...';

      try {
        var resp = await fetch('/api/prefixes/' + d.prefixId + '/bindings/' + d.bindingId + '?account_id=' + encodeURIComponent(d.accountId), {
          method: 'DELETE'
        });
        var data = await resp.json();
        if (data.ok) {
          closeDeleteBindingModal();
          delete childData[d.rowKey];
          expandedRows[d.rowKey] = false;
          setTimeout(function() { toggleRow(d.rowKey); }, 100);
          refreshActivityLog();
        } else {
          showInlineMsg('delete-binding-error', 'Delete failed: ' + (data.error || 'Unknown error'), 'error');
          btn.disabled = false;
          btn.textContent = 'Delete';
        }
      } catch (e) {
        showInlineMsg('delete-binding-error', 'Delete failed: ' + e, 'error');
        btn.disabled = false;
        btn.textContent = 'Delete';
      }
    }

    // ─── Delete BGP Child Prefix ──────────────────────────────────
    var pendingDeleteBgpPrefix = null;

    function confirmDeleteBgpPrefix(rowKey, bgpPrefixId, cidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      pendingDeleteBgpPrefix = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, bgpPrefixId: bgpPrefixId, cidr: cidr };
      var parentCidr = prefix.cidr;
      var isFullPrefix = parentCidr && cidrEquals(cidr, parentCidr);
      var noun = isFullPrefix ? 'BGP prefix' : 'BGP child prefix';
      document.getElementById('delete-bgp-prefix-title').textContent = isFullPrefix ? 'Delete BGP Prefix' : 'Delete BGP Child Prefix';
      var btn = document.getElementById('delete-bgp-prefix-btn');
      btn.textContent = 'Delete';
      clearInlineMsg('delete-bgp-prefix-error');

      // A BGP prefix equal to the parent can only be removed once nothing else
      // depends on the prefix (other BGP prefixes, service bindings, delegations).
      var deps = isFullPrefix ? blockingDependencies(rowKey, parentCidr) : { total: 0 };
      if (deps.total > 0) {
        document.getElementById('delete-bgp-prefix-message').innerHTML = dependencyBlockMessage(deps);
        btn.disabled = true;
      } else {
        document.getElementById('delete-bgp-prefix-message').innerHTML =
          'Are you sure you want to delete the ' + noun + ' <strong class="font-mono">' + escHtml(cidr) + '</strong>?';
        btn.disabled = false;
      }
      document.getElementById('delete-bgp-prefix-modal').classList.remove('hidden');
    }

    function closeDeleteBgpPrefixModal() {
      document.getElementById('delete-bgp-prefix-modal').classList.add('hidden');
      pendingDeleteBgpPrefix = null;
    }

    async function executeDeleteBgpPrefix() {
      if (!pendingDeleteBgpPrefix) return;
      var d = pendingDeleteBgpPrefix;
      var btn = document.getElementById('delete-bgp-prefix-btn');
      btn.disabled = true;
      btn.textContent = 'Deleting...';

      try {
        var resp = await fetch('/api/prefixes/' + d.prefixId + '/bgp/' + d.bgpPrefixId + '?account_id=' + encodeURIComponent(d.accountId), {
          method: 'DELETE'
        });
        var data = await resp.json();
        if (data.ok) {
          closeDeleteBgpPrefixModal();
          delete childData[d.rowKey];
          expandedRows[d.rowKey] = false;
          setTimeout(function() { toggleRow(d.rowKey); }, 100);
          refreshActivityLog();
        } else {
          showInlineMsg('delete-bgp-prefix-error', 'Delete failed: ' + (data.error || 'Unknown error'), 'error');
          btn.disabled = false;
          btn.textContent = 'Delete';
        }
      } catch (e) {
        showInlineMsg('delete-bgp-prefix-error', 'Delete failed: ' + e, 'error');
        btn.disabled = false;
        btn.textContent = 'Delete';
      }
    }

    // ─── Delete Parent Prefix ─────────────────────────────────────
    var pendingDeletePrefix = null;

    async function confirmDeletePrefix(rowKey, cidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      var prefixId = prefix.id;
      pendingDeletePrefix = { rowKey: rowKey, prefixId: prefixId, accountId: prefix._account_id, cidr: cidr };
      var msgEl = document.getElementById('delete-prefix-message');
      var btn = document.getElementById('delete-prefix-btn');
      btn.textContent = 'Delete';
      btn.disabled = true;
      clearInlineMsg('delete-prefix-error');
      msgEl.innerHTML = 'Checking dependencies for <strong class="font-mono">' + escHtml(cidr) + '</strong>...';
      document.getElementById('delete-prefix-modal').classList.remove('hidden');

      // The parent prefix can only be deleted once its dependent resources are
      // gone (child BGP prefixes, service bindings, delegations). The default
      // BGP prefix equal to the parent is not counted as a dependency.
      await ensureChildData(rowKey);
      // Bail if the modal was closed or switched to another prefix meanwhile.
      if (!pendingDeletePrefix || pendingDeletePrefix.rowKey !== rowKey) return;

      var deps = blockingDependencies(rowKey, cidr);
      if (deps.total > 0) {
        msgEl.innerHTML = dependencyBlockMessage(deps);
        btn.disabled = true;
      } else {
        msgEl.innerHTML = 'Are you sure you want to delete the prefix <strong class="font-mono">' + escHtml(cidr) + '</strong>?';
        btn.disabled = false;
      }
    }

    function closeDeletePrefixModal() {
      document.getElementById('delete-prefix-modal').classList.add('hidden');
      pendingDeletePrefix = null;
    }

    async function executeDeletePrefix() {
      if (!pendingDeletePrefix) return;
      var d = pendingDeletePrefix;
      var btn = document.getElementById('delete-prefix-btn');
      btn.disabled = true;
      btn.textContent = 'Deleting...';

      try {
        var resp = await fetch('/api/prefixes/' + d.prefixId + '?account_id=' + encodeURIComponent(d.accountId), {
          method: 'DELETE'
        });
        var data = await resp.json();
        if (data.ok) {
          closeDeletePrefixModal();
          delete childData[d.rowKey];
          delete expandedRows[d.rowKey];
          await loadPrefixes();
          refreshActivityLog();
        } else {
          showInlineMsg('delete-prefix-error', 'Delete failed: ' + (data.error || 'Unknown error'), 'error');
          btn.disabled = false;
          btn.textContent = 'Delete';
        }
      } catch (e) {
        showInlineMsg('delete-prefix-error', 'Delete failed: ' + e, 'error');
        btn.disabled = false;
        btn.textContent = 'Delete';
      }
    }

    // ─── Delegation Modal ──────────────────────────────────────────

    function openDelegationModal(rowKey, parentCidr) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      delegationModalContext = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, parentCidr: parentCidr };
      var parsed = parseCIDR(parentCidr);
      if (!parsed) return;

      // Set prefix label
      document.getElementById('delegation-modal-prefix').textContent = 'Prefix: ' + parentCidr;

      // Pre-fill IP with parent network address
      document.getElementById('delegation-ip').value = ipToString(parsed.network, parsed.v6);

      // Populate mask dropdown (parent mask through /24 for IPv4, /48 for IPv6)
      var maskSel = document.getElementById('delegation-mask');
      var minMask = parsed.maskLen;
      var maxMask = parsed.v6 ? 48 : 24;
      var html = '';
      for (var m = minMask; m <= maxMask; m++) {
        html += '<option value="' + m + '"' + (m === parsed.maskLen ? ' selected' : '') + '>/' + m + '</option>';
      }
      maskSel.innerHTML = html;

      // Clear fields
      document.getElementById('delegation-account-id').value = '';
      document.getElementById('delegation-description').value = '';
      document.getElementById('delegation-error').classList.add('hidden');
      document.getElementById('delegation-submit-btn').disabled = false;
      document.getElementById('delegation-submit-btn').textContent = 'Create Delegation';

      document.getElementById('delegation-modal').classList.remove('hidden');
    }

    function closeDelegationModal() {
      document.getElementById('delegation-modal').classList.add('hidden');
      delegationModalContext = null;
    }

    function validateDelegation() {
      if (!delegationModalContext) return 'No context';
      var parentCidr = delegationModalContext.parentCidr;
      var parentParsed = parseCIDR(parentCidr);
      if (!parentParsed) return 'Invalid parent prefix';

      var ip = document.getElementById('delegation-ip').value.trim();
      var mask = document.getElementById('delegation-mask').value;
      if (!ip) return 'IP address is required';

      var delegatedAccountId = document.getElementById('delegation-account-id').value.trim();
      if (!delegatedAccountId) return 'Delegated Account ID is required';

      var childCidr = ip + '/' + mask;
      var childParsed = parseCIDR(childCidr);
      if (!childParsed) return 'Invalid IP address';

      // Check address family matches
      if (childParsed.v6 !== parentParsed.v6) return 'Address family mismatch (IPv4 vs IPv6)';

      // Check containment within parent prefix
      if (!cidrContains(parentParsed, childParsed)) return 'CIDR ' + childCidr + ' is not within parent prefix ' + parentCidr;

      return null; // valid
    }

    async function submitDelegation() {
      if (!delegationModalContext) return;

      var validationError = validateDelegation();
      if (validationError) {
        var errEl = document.getElementById('delegation-error');
        errEl.textContent = validationError;
        errEl.classList.remove('hidden');
        return;
      }

      var ip = document.getElementById('delegation-ip').value.trim();
      var mask = document.getElementById('delegation-mask').value;
      var cidr = ip + '/' + mask;
      var delegatedAccountId = document.getElementById('delegation-account-id').value.trim();
      var description = document.getElementById('delegation-description').value.trim();
      var prefixId = delegationModalContext.prefixId;

      // Disable button and show loading
      var btn = document.getElementById('delegation-submit-btn');
      btn.disabled = true;
      btn.textContent = 'Creating...';
      document.getElementById('delegation-error').classList.add('hidden');

      try {
        var postBody = { cidr: cidr, delegated_account_id: delegatedAccountId, account_id: delegationModalContext.accountId };
        if (description) postBody.description = description;
        var resp = await fetch('/api/prefixes/' + prefixId + '/delegations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(postBody)
        });
        var data = await resp.json();
        if (data.ok) {
          var refreshKey = delegationModalContext.rowKey;
          closeDelegationModal();
          // Refresh the child data for this prefix
          delete childData[refreshKey];
          expandedRows[refreshKey] = false;
          setTimeout(function() { toggleRow(refreshKey); }, 100);
          refreshActivityLog();
        } else {
          var errEl = document.getElementById('delegation-error');
          errEl.textContent = data.error || 'Failed to create delegation';
          errEl.classList.remove('hidden');
        }
      } catch (e) {
        var errEl = document.getElementById('delegation-error');
        errEl.textContent = 'Request failed: ' + e;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Create Delegation';
      }
    }

    // ─── Delete Delegation ───────────────────────────────────────

    function confirmDeleteDelegation(rowKey, delegationId, cidr, delegatedAccountId) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      pendingDeleteDelegation = { rowKey: rowKey, prefixId: prefix.id, accountId: prefix._account_id, delegationId: delegationId, cidr: cidr, delegatedAccountId: delegatedAccountId };
      document.getElementById('delete-delegation-message').innerHTML =
        'Are you sure you want to delete the delegation of <strong class="font-mono">' + escHtml(cidr) + '</strong> to account <strong class="font-mono">' + escHtml(delegatedAccountId) + '</strong>?';
      document.getElementById('delete-delegation-btn').disabled = false;
      document.getElementById('delete-delegation-btn').textContent = 'Delete';
      clearInlineMsg('delete-delegation-error');
      document.getElementById('delete-delegation-modal').classList.remove('hidden');
    }

    function closeDeleteDelegationModal() {
      document.getElementById('delete-delegation-modal').classList.add('hidden');
      pendingDeleteDelegation = null;
    }

    async function executeDeleteDelegation() {
      if (!pendingDeleteDelegation) return;
      var d = pendingDeleteDelegation;
      var btn = document.getElementById('delete-delegation-btn');
      btn.disabled = true;
      btn.textContent = 'Deleting...';

      try {
        var resp = await fetch('/api/prefixes/' + d.prefixId + '/delegations/' + d.delegationId + '?account_id=' + encodeURIComponent(d.accountId), {
          method: 'DELETE'
        });
        var data = await resp.json();
        if (data.ok) {
          closeDeleteDelegationModal();
          delete childData[d.rowKey];
          expandedRows[d.rowKey] = false;
          setTimeout(function() { toggleRow(d.rowKey); }, 100);
          refreshActivityLog();
        } else {
          showInlineMsg('delete-delegation-error', 'Delete failed: ' + (data.error || 'Unknown error'), 'error');
          btn.disabled = false;
          btn.textContent = 'Delete';
        }
      } catch (e) {
        showInlineMsg('delete-delegation-error', 'Delete failed: ' + e, 'error');
        btn.disabled = false;
        btn.textContent = 'Delete';
      }
    }

    // ─── Inline Edit Delegation Description ─────────────────────────
    function startEditDelegationDesc(delegationId, prefixId, currentDesc) {
      var delegationKey = prefixId + '::' + delegationId;
      var container = document.getElementById('del-desc-' + delegationKey);
      if (!container) return;
      container.innerHTML =
        '<input id="del-desc-input-' + delegationKey + '" type="text" value="' + escAttr(currentDesc) + '" placeholder="Add description" class="px-1.5 py-0.5 rounded border border-cf-border bg-cf-dark text-[10px] text-white focus:border-cf-orange focus:outline-none" style="width:140px" onkeydown="if(event.key===\\'Enter\\')saveDelegationDesc(\\'' + escAttr(delegationId) + '\\',\\'' + escAttr(prefixId) + '\\');if(event.key===\\'Escape\\')cancelEditDelegationDesc(\\'' + escAttr(delegationId) + '\\',\\'' + escAttr(prefixId) + '\\')">' +
        '<button onclick="event.stopPropagation();saveDelegationDesc(\\'' + escAttr(delegationId) + '\\',\\'' + escAttr(prefixId) + '\\')" class="text-teal-400 hover:text-teal-300 ml-1" title="Save"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg></button>' +
        '<button onclick="event.stopPropagation();cancelEditDelegationDesc(\\'' + escAttr(delegationId) + '\\',\\'' + escAttr(prefixId) + '\\')" class="text-cf-gray hover:text-red-400 ml-0.5" title="Cancel"><svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>';
      var inp = document.getElementById('del-desc-input-' + delegationKey);
      if (inp) { inp.focus(); inp.select(); }
    }

    async function saveDelegationDesc(delegationId, prefixId) {
      var delegationKey = prefixId + '::' + delegationId;
      var inp = document.getElementById('del-desc-input-' + delegationKey);
      if (!inp) return;
      var desc = inp.value.trim();

      try {
        var resp = await fetch('/api/delegations/' + delegationId + '/description', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ description: desc, account_id: prefixByKey(prefixId)._account_id })
        });
        var data = await resp.json();
        if (data.ok) {
          // Update local childData so re-render shows the new description
          var cd = childData[prefixId];
          if (cd && cd.delegations) {
            for (var i = 0; i < cd.delegations.length; i++) {
              if (cd.delegations[i].id === delegationId) {
                cd.delegations[i].description = desc;
                break;
              }
            }
          }
          renderPrefixTable();
          showInlineMsg('prefix-msg', 'Description saved.', 'success');
        } else {
          showInlineMsg('prefix-msg', 'Failed to save description: ' + (data.error || 'Unknown error'), 'error');
        }
      } catch (e) {
        showInlineMsg('prefix-msg', 'Failed to save description: ' + e, 'error');
      }
    }

    function cancelEditDelegationDesc(delegationId, prefixId) {
      // Re-render to restore the display state
      renderPrefixTable();
    }

    // ─── Add Prefix Modal ──────────────────────────────────────────
    var addPrefixLoaDocumentId = null;
    var addPrefixValidationResult = null;
    var addPrefixRows = [{ cidr: '', asn: '13335' }];

    // Non-routable IPv4 ranges (network BigInt, prefix length)
    var NON_ROUTABLE_V4 = [
      { cidr: '0.0.0.0/8' },
      { cidr: '10.0.0.0/8' },
      { cidr: '100.64.0.0/10' },
      { cidr: '127.0.0.0/8' },
      { cidr: '169.254.0.0/16' },
      { cidr: '172.16.0.0/12' },
      { cidr: '192.0.2.0/24' },
      { cidr: '192.168.0.0/16' },
      { cidr: '198.51.100.0/24' },
      { cidr: '203.0.113.0/24' },
      { cidr: '224.0.0.0/4' },
      { cidr: '240.0.0.0/4' }
    ];

    var NON_ROUTABLE_V6 = [
      { cidr: '::1/128' },
      { cidr: 'fc00::/7' },
      { cidr: 'fe80::/10' },
      { cidr: 'ff00::/8' },
      { cidr: '2001:db8::/32' },
      { cidr: '100::/64' },
      { cidr: '::ffff:0:0/96' }
    ];

    function workflowAccountId() {
      return addPrefixAccountId || (activeAccountId !== 'all' ? activeAccountId : '');
    }

    function openAddPrefixModal() {
      if (!activeAccountId) {
        showInlineMsg('prefix-msg', 'Please configure an account in Settings first.', 'error');
        return;
      }
      var selectingAggregateTarget = activeAccountId === 'all' && savedAccounts.length > 1;
      addPrefixAccountId = selectingAggregateTarget ? '' : activeAccountId;
      var accountWrap = document.getElementById('add-prefix-account-wrap');
      var accountSel = document.getElementById('add-prefix-account');
      accountWrap.classList.toggle('hidden', !selectingAggregateTarget);
      accountSel.innerHTML = (selectingAggregateTarget ? '<option value="">Select target account...</option>' : '') + accountOptions(false);
      accountSel.value = addPrefixAccountId;
      // Reset state
      addPrefixLoaDocumentId = null;
      addPrefixValidationResult = null;
      addPrefixRows = [{ cidr: '', asn: '13335' }];

      document.getElementById('add-prefix-description').value = '';
      addPrefixTags = [];
      var tagsInput = document.getElementById('add-prefix-tags-input');
      if (tagsInput) tagsInput.value = '';
      renderAddPrefixTags();
      var skipRirCb = document.getElementById('add-prefix-skip-rir');
      if (skipRirCb) skipRirCb.checked = false;
      var asnModeRadios = document.querySelectorAll('input[name="add-prefix-asn-mode"]');
      asnModeRadios.forEach(function(r) { r.checked = r.value === 'new'; });
      var autnumCreateCb = document.getElementById('add-prefix-autnum-create');
      if (autnumCreateCb) autnumCreateCb.checked = true;
      onAsnValidationModeChange();
      document.getElementById('add-prefix-error').classList.add('hidden');
      document.getElementById('add-prefix-validation-results').classList.add('hidden');
      document.getElementById('add-prefix-batch-results').classList.add('hidden');
      document.getElementById('add-prefix-submit-btn').disabled = false;
      document.getElementById('add-prefix-submit-btn').textContent = 'Add Prefix';
      var valBtn = document.getElementById('add-prefix-validate-btn');
      valBtn.disabled = false;
      valBtn.innerHTML = '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Validate IRR / ROA';
      document.getElementById('add-prefix-loa-status').innerHTML = '';

      var loaRadios = document.querySelectorAll('input[name="add-prefix-loa-mode"]');
      loaRadios.forEach(function(r, i) { r.checked = i === 0; });
      document.getElementById('add-prefix-loa-upload-wrap').classList.add('hidden');
      document.getElementById('add-prefix-loa-generate-wrap').classList.add('hidden');
      document.getElementById('add-prefix-loa-generate-status').innerHTML = '';

      // Reset file input
      var fileInput = document.getElementById('add-prefix-loa-file');
      if (fileInput) fileInput.value = '';

      renderAddPrefixRows();
      document.getElementById('add-prefix-modal').classList.remove('hidden');
    }

    function closeAddPrefixModal() {
      document.getElementById('add-prefix-modal').classList.add('hidden');
      addPrefixLoaDocumentId = null;
      addPrefixValidationResult = null;
      addPrefixTags = [];
    }

    // ─── Add Prefix tag chips ────────────────────────────────────
    var addPrefixTags = [];

    function renderAddPrefixTags() {
      var container = document.getElementById('add-prefix-tags-chips');
      if (!container) return;
      var html = '';
      for (var i = 0; i < addPrefixTags.length; i++) {
        html += '<span class="badge-tag inline-flex items-center gap-1">#' + escHtml(addPrefixTags[i]) +
          '<button type="button" onclick="event.stopPropagation();removeAddPrefixTag(' + i + ')" class="hover:text-red-400" title="Remove tag" aria-label="Remove tag">&times;</button></span>';
      }
      container.innerHTML = html;
    }

    function addAddPrefixTag(raw) {
      if (!raw) return;
      // Split on commas/whitespace so pasting multiple tags works; strip a
      // leading '#' and keep only the chars the tag regex supports.
      var parts = String(raw).split(/[\\s,]+/);
      for (var i = 0; i < parts.length; i++) {
        var tag = parts[i].replace(/^#/, '').replace(/[^a-zA-Z0-9_-]/g, '');
        if (!tag) continue;
        var exists = addPrefixTags.some(function(t) { return t.toLowerCase() === tag.toLowerCase(); });
        if (!exists) addPrefixTags.push(tag);
      }
      renderAddPrefixTags();
    }

    function removeAddPrefixTag(index) {
      addPrefixTags.splice(index, 1);
      renderAddPrefixTags();
    }

    function handleAddPrefixTagKeydown(input, event) {
      if (event.key === 'Enter' || event.key === ',') {
        event.preventDefault();
        addAddPrefixTag(input.value);
        input.value = '';
      } else if (event.key === 'Backspace' && input.value === '' && addPrefixTags.length > 0) {
        removeAddPrefixTag(addPrefixTags.length - 1);
      }
    }

    // Merge the tag chips into a description string as #tags, skipping any tag
    // already present (case-insensitive) in the typed description.
    function mergeTagsIntoDescription(description) {
      var existing = extractTags(description);
      var out = description || '';
      for (var i = 0; i < addPrefixTags.length; i++) {
        if (existing.indexOf(addPrefixTags[i].toLowerCase()) === -1) {
          out = (out ? out + ' ' : '') + '#' + addPrefixTags[i];
        }
      }
      return out.trim();
    }

    function renderAddPrefixRows() {
      var container = document.getElementById('add-prefix-rows');
      var html = '';
      for (var i = 0; i < addPrefixRows.length; i++) {
        html += '<div class="flex items-center gap-2">';
        html += '<input type="text" placeholder="e.g. 192.0.2.0/24" value="' + escAttr(addPrefixRows[i].cidr) + '" oninput="updateAddPrefixRow(' + i + ',\\'cidr\\',this.value)" class="flex-1 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">';
        html += '<input type="text" placeholder="13335" value="' + escAttr(addPrefixRows[i].asn) + '" oninput="updateAddPrefixRow(' + i + ',\\'asn\\',this.value)" class="w-28 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">';
        if (addPrefixRows.length > 1) {
          html += '<button type="button" onclick="removeAddPrefixRow(' + i + ')" class="p-1 text-cf-gray hover:text-red-400 transition" title="Remove"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>';
        } else {
          html += '<div class="w-5"></div>';
        }
        html += '</div>';
      }
      container.innerHTML = html;
      // Update submit button label
      var btn = document.getElementById('add-prefix-submit-btn');
      if (btn && !btn.disabled) {
        btn.textContent = addPrefixRows.length > 1 ? 'Add ' + addPrefixRows.length + ' Prefixes' : 'Add Prefix';
      }
    }

    function addAddPrefixRow() {
      addPrefixRows.push({ cidr: '', asn: '13335' });
      renderAddPrefixRows();
      // Focus the new CIDR input
      var rows = document.getElementById('add-prefix-rows');
      var inputs = rows.querySelectorAll('input[type="text"]');
      if (inputs.length >= 2) inputs[inputs.length - 2].focus();
    }

    function removeAddPrefixRow(index) {
      if (addPrefixRows.length <= 1) return;
      addPrefixRows.splice(index, 1);
      renderAddPrefixRows();
    }

    function updateAddPrefixRow(index, field, value) {
      if (addPrefixRows[index]) {
        addPrefixRows[index][field] = value;
      }
      // Update submit button count when rows change
      var btn = document.getElementById('add-prefix-submit-btn');
      if (btn && !btn.disabled) {
        btn.textContent = addPrefixRows.length > 1 ? 'Add ' + addPrefixRows.length + ' Prefixes' : 'Add Prefix';
      }
    }

    function onLoaModeChange() {
      var mode = document.querySelector('input[name="add-prefix-loa-mode"]:checked').value;
      var uploadWrap = document.getElementById('add-prefix-loa-upload-wrap');
      var generateWrap = document.getElementById('add-prefix-loa-generate-wrap');

      uploadWrap.classList.add('hidden');
      generateWrap.classList.add('hidden');

      if (mode === 'upload') {
        uploadWrap.classList.remove('hidden');
      } else if (mode === 'generate') {
        generateWrap.classList.remove('hidden');
      } else {
        // delegate mode — reset upload state
        addPrefixLoaDocumentId = null;
        document.getElementById('add-prefix-loa-status').innerHTML = '';
      }
    }

    // Show the "create aut-num if missing" sub-option only for the net-new ASN
    // mode; an already-validated ASN never touches the aut-num.
    function onAsnValidationModeChange() {
      var modeEl = document.querySelector('input[name="add-prefix-asn-mode"]:checked');
      var mode = modeEl ? modeEl.value : 'new';
      var wrap = document.getElementById('add-prefix-autnum-create-wrap');
      if (wrap) wrap.style.display = mode === 'new' ? '' : 'none';
    }

    async function onLoaFileSelected() {
      var fileInput = document.getElementById('add-prefix-loa-file');
      var statusEl = document.getElementById('add-prefix-loa-status');
      if (!fileInput.files || fileInput.files.length === 0) return;

      var file = fileInput.files[0];

      // Client-side validation
      if (file.size > 10 * 1024 * 1024) {
        statusEl.innerHTML = '<span class="text-red-400">File exceeds 10MB limit</span>';
        return;
      }
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        statusEl.innerHTML = '<span class="text-red-400">Only PDF files are accepted</span>';
        return;
      }

      statusEl.innerHTML = '<div class="spinner" style="width:12px;height:12px;display:inline-block"></div> <span class="text-cf-gray">Uploading...</span>';

      try {
        var formData = new FormData();
        formData.append('loa_document', file);
        formData.append('account_id', workflowAccountId());

        var resp = await fetch('/api/loa-upload', {
          method: 'POST',
          body: formData
        });
        var data = await resp.json();
        if (data.ok && data.loa_document) {
          addPrefixLoaDocumentId = data.loa_document.id;
          statusEl.innerHTML = '<span class="badge-valid">Uploaded</span> <span class="text-cf-gray">' + escHtml(data.loa_document.filename || file.name) + '</span>';
        } else {
          statusEl.innerHTML = '<span class="text-red-400">' + escHtml(data.error || 'Upload failed') + '</span>';
        }
      } catch (e) {
        statusEl.innerHTML = '<span class="text-red-400">Upload failed: ' + escHtml(String(e)) + '</span>';
      }
    }

    // ─── LOA Generator ──────────────────────────────────────────────
    var loaPrefixRows = [];

    function openLoaGeneratorModal() {
      document.getElementById('loa-company-name').value = '';
      // Default date to today
      var today = new Date();
      var yyyy = today.getFullYear();
      var mm = String(today.getMonth() + 1).padStart(2, '0');
      var dd = String(today.getDate()).padStart(2, '0');
      document.getElementById('loa-date').value = yyyy + '-' + mm + '-' + dd;
      document.getElementById('loa-email').value = '';
      document.getElementById('loa-telephone').value = '';
      document.getElementById('loa-signatory-name').value = '';
      document.getElementById('loa-signatory-title').value = '';
      document.getElementById('loa-company-address').value = '';
      document.getElementById('loa-generator-error').classList.add('hidden');
      // Copy prefixes from Add Prefix modal if any have been entered
      var hasEntries = addPrefixRows.some(function(r) { return r.cidr.trim() !== ''; });
      if (hasEntries) {
        loaPrefixRows = addPrefixRows
          .filter(function(r) { return r.cidr.trim() !== ''; })
          .map(function(r) { return { prefix: r.cidr.trim(), asn: r.asn.trim() }; });
      } else {
        loaPrefixRows = [{ prefix: '', asn: '' }];
      }
      renderLoaPrefixRows();
      document.getElementById('loa-generator-modal').classList.remove('hidden');
    }

    function closeLoaGeneratorModal() {
      document.getElementById('loa-generator-modal').classList.add('hidden');
    }

    function renderLoaPrefixRows() {
      var container = document.getElementById('loa-prefix-rows');
      var html = '';
      for (var i = 0; i < loaPrefixRows.length; i++) {
        html += '<div class="flex items-center gap-2">';
        html += '<input type="text" placeholder="e.g. 192.0.2.0/24" value="' + escAttr(loaPrefixRows[i].prefix) + '" oninput="updateLoaPrefixRow(' + i + ',\\'prefix\\',this.value)" class="flex-1 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">';
        html += '<span class="text-cf-gray text-xs">AS</span>';
        html += '<input type="number" placeholder="e.g. 13335" value="' + escAttr(loaPrefixRows[i].asn) + '" oninput="updateLoaPrefixRow(' + i + ',\\'asn\\',this.value)" class="w-28 px-2.5 py-1.5 rounded-lg border border-cf-border bg-cf-dark text-sm text-white font-mono focus:border-cf-orange focus:outline-none">';
        if (loaPrefixRows.length > 1) {
          html += '<button type="button" onclick="removeLoaPrefixRow(' + i + ')" class="p-1 text-cf-gray hover:text-red-400 transition" title="Remove"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg></button>';
        } else {
          html += '<div class="w-5"></div>';
        }
        html += '</div>';
      }
      container.innerHTML = html;
    }

    function updateLoaPrefixRow(index, field, value) {
      if (loaPrefixRows[index]) {
        loaPrefixRows[index][field] = value;
      }
    }

    function addLoaPrefixRow() {
      loaPrefixRows.push({ prefix: '', asn: '' });
      renderLoaPrefixRows();
    }

    function removeLoaPrefixRow(index) {
      loaPrefixRows.splice(index, 1);
      renderLoaPrefixRows();
    }

    function validateLoaForm() {
      var companyName = document.getElementById('loa-company-name').value.trim();
      if (!companyName) return 'Company name is required';
      var date = document.getElementById('loa-date').value;
      if (!date) return 'Date is required';
      // Validate prefix rows
      for (var i = 0; i < loaPrefixRows.length; i++) {
        var p = loaPrefixRows[i].prefix.trim();
        var a = loaPrefixRows[i].asn.trim();
        if (!p) return 'Prefix is required in row ' + (i + 1);
        if (!a) return 'ASN is required in row ' + (i + 1);
        var asnNum = parseInt(a, 10);
        if (isNaN(asnNum) || asnNum < 1 || asnNum > 4294967295) return 'Invalid ASN in row ' + (i + 1);
      }
      var email = document.getElementById('loa-email').value.trim();
      if (!email) return 'Email address is required';
      var telephone = document.getElementById('loa-telephone').value.trim();
      if (!telephone) return 'Telephone number is required';
      var sigName = document.getElementById('loa-signatory-name').value.trim();
      if (!sigName) return 'Signatory name is required';
      var sigTitle = document.getElementById('loa-signatory-title').value.trim();
      if (!sigTitle) return 'Signatory title is required';
      var address = document.getElementById('loa-company-address').value.trim();
      if (!address) return 'Company address is required';
      return null;
    }

    async function generateLoaDocx() {
      var err = validateLoaForm();
      if (err) {
        var errEl = document.getElementById('loa-generator-error');
        errEl.textContent = err;
        errEl.classList.remove('hidden');
        return;
      }
      document.getElementById('loa-generator-error').classList.add('hidden');

      var companyName = document.getElementById('loa-company-name').value.trim();
      var dateVal = document.getElementById('loa-date').value;
      var email = document.getElementById('loa-email').value.trim();
      var telephone = document.getElementById('loa-telephone').value.trim();
      var sigName = document.getElementById('loa-signatory-name').value.trim();
      var sigTitle = document.getElementById('loa-signatory-title').value.trim();
      var companyAddress = document.getElementById('loa-company-address').value.trim();

      // Format date for display
      var dateParts = dateVal.split('-');
      var dateObj = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
      var displayDate = dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

      var btn = document.getElementById('loa-generate-btn');
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner" style="width:14px;height:14px"></div> Generating...';

      try {
        var D = window.docx;

        // Build prefix list paragraphs
        var prefixParagraphs = [];
        for (var i = 0; i < loaPrefixRows.length; i++) {
          var pf = loaPrefixRows[i].prefix.trim();
          var an = loaPrefixRows[i].asn.trim();
          prefixParagraphs.push(
            new D.Paragraph({
              children: [new D.TextRun({ text: pf + '    AS' + an, font: 'Calibri', size: 22 })],
              spacing: { after: 80 },
              indent: { left: 720 }
            })
          );
        }

        // Build address lines
        var addressLines = companyAddress.split('\\n');
        var addressParagraphs = [];
        for (var i = 0; i < addressLines.length; i++) {
          addressParagraphs.push(
            new D.Paragraph({
              children: [new D.TextRun({ text: addressLines[i].trim(), font: 'Calibri', size: 22 })],
              spacing: { after: 40 }
            })
          );
        }

        var dashLine = '- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -';

        var doc = new D.Document({
          sections: [{
            properties: {
              page: {
                margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
              }
            },
            children: [
              // Blank space for letterhead
              new D.Paragraph({ spacing: { after: 600 } }),
              new D.Paragraph({ spacing: { after: 600 } }),
              // Title
              new D.Paragraph({
                children: [new D.TextRun({ text: 'LETTER OF AGENCY ("LOA")', bold: true, font: 'Calibri', size: 28 })],
                alignment: D.AlignmentType.CENTER,
                spacing: { after: 400 }
              }),
              // Date
              new D.Paragraph({
                children: [new D.TextRun({ text: displayDate, font: 'Calibri', size: 22 })],
                spacing: { after: 400 }
              }),
              // Salutation
              new D.Paragraph({
                children: [new D.TextRun({ text: 'To whom it may concern:', font: 'Calibri', size: 22 })],
                spacing: { after: 300 }
              }),
              // Authorization paragraph
              new D.Paragraph({
                children: [
                  new D.TextRun({ text: companyName, bold: true, font: 'Calibri', size: 22 }),
                  new D.TextRun({ text: ' (the "Company") authorizes Cloudflare, Inc. with AS13335 to advertise the following IP address blocks / originating ASNs:', font: 'Calibri', size: 22 })
                ],
                spacing: { after: 300 }
              }),
              // Dash separator
              new D.Paragraph({
                children: [new D.TextRun({ text: dashLine, font: 'Calibri', size: 22 })],
                spacing: { after: 120 }
              }),
              // Prefix rows
              ...prefixParagraphs,
              // Dash separator
              new D.Paragraph({
                children: [new D.TextRun({ text: dashLine, font: 'Calibri', size: 22 })],
                spacing: { before: 120, after: 300 }
              }),
              // Declaration
              new D.Paragraph({
                children: [new D.TextRun({ text: 'As a representative of the Company that is the owner of the aforementioned IP address blocks / originating ASNs, I hereby declare that I am authorized to sign this LOA on the Company\\'s behalf.', font: 'Calibri', size: 22 })],
                spacing: { after: 300 }
              }),
              // Contact
              new D.Paragraph({
                children: [
                  new D.TextRun({ text: 'Should you have any questions please email me at ', font: 'Calibri', size: 22 }),
                  new D.TextRun({ text: email, bold: true, font: 'Calibri', size: 22 }),
                  new D.TextRun({ text: ', or call: ', font: 'Calibri', size: 22 }),
                  new D.TextRun({ text: telephone, bold: true, font: 'Calibri', size: 22 })
                ],
                spacing: { after: 400 }
              }),
              // Regards
              new D.Paragraph({
                children: [new D.TextRun({ text: 'Regards,', font: 'Calibri', size: 22 })],
                spacing: { after: 200 }
              }),
              // Blank lines for signature
              new D.Paragraph({ spacing: { after: 200 } }),
              new D.Paragraph({
                children: [new D.TextRun({ text: '________________________________________', color: 'AAAAAA', font: 'Calibri', size: 22 })],
                spacing: { after: 100 }
              }),
              new D.Paragraph({
                children: [new D.TextRun({ text: '[SIGNATURE]', color: 'AAAAAA', italics: true, font: 'Calibri', size: 20 })],
                spacing: { after: 300 }
              }),
              // Signatory details
              new D.Paragraph({
                children: [new D.TextRun({ text: sigName, font: 'Calibri', size: 22 })],
                spacing: { after: 40 }
              }),
              new D.Paragraph({
                children: [new D.TextRun({ text: sigTitle, font: 'Calibri', size: 22 })],
                spacing: { after: 40 }
              }),
              new D.Paragraph({
                children: [new D.TextRun({ text: companyName, font: 'Calibri', size: 22 })],
                spacing: { after: 40 }
              }),
              ...addressParagraphs,
              // Company stamp placeholder
              new D.Paragraph({
                children: [new D.TextRun({ text: '[COMPANY STAMP]', color: 'AAAAAA', italics: true, font: 'Calibri', size: 20 })],
                spacing: { before: 300 }
              })
            ]
          }]
        });

        var blob = await D.Packer.toBlob(doc);

        // Trigger download
        var safeName = companyName.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
        var fileName = 'LOA_' + safeName + '_' + dateVal + '.docx';
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        // Close generator modal
        closeLoaGeneratorModal();

        // Switch LOA mode to upload and show success message
        var uploadRadio = document.querySelector('input[name="add-prefix-loa-mode"][value="upload"]');
        if (uploadRadio) {
          uploadRadio.checked = true;
          onLoaModeChange();
        }
        var genStatus = document.getElementById('add-prefix-loa-generate-status');
        if (genStatus) genStatus.innerHTML = '<span class="badge-valid">Downloaded</span>';
        var uploadStatus = document.getElementById('add-prefix-loa-status');
        if (uploadStatus) uploadStatus.innerHTML = '<span class="text-[10px]" style="color:#22c55e">LOA downloaded as ' + escHtml(fileName) + '. Edit in Word to add letterhead &amp; signature, save as PDF, then upload here.</span>';

      } catch (e) {
        var errEl = document.getElementById('loa-generator-error');
        errEl.textContent = 'Failed to generate document: ' + String(e);
        errEl.classList.remove('hidden');
        console.error('[LOA Generator]', e);
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg> Generate &amp; Download';
      }
    }

    function validateNewPrefix() {
      if (!workflowAccountId()) return 'Select a target account for the new prefix.';
      // Validate each prefix row
      for (var i = 0; i < addPrefixRows.length; i++) {
        var row = addPrefixRows[i];
        var cidr = row.cidr.trim();
        var asnStr = row.asn.trim();

        if (!cidr) return 'Row ' + (i + 1) + ': CIDR is required';

        // Parse and validate CIDR
        var parsed = parseCIDR(cidr);
        if (!parsed) return 'Row ' + (i + 1) + ': Invalid CIDR format (' + cidr + '). Use e.g. 192.0.2.0/24 or 2001:db8::/32';

        var parts = cidr.split('/');
        var maskLen = parseInt(parts[1], 10);
        if (isNaN(maskLen)) return 'Row ' + (i + 1) + ': Missing prefix length (e.g. /24)';

        if (!parsed.v6 && maskLen > 24) return 'Row ' + (i + 1) + ': IPv4 prefix must be /24 or shorter';
        if (parsed.v6 && maskLen < 32) return 'Row ' + (i + 1) + ': IPv6 prefix must be /32 or longer';
        if (parsed.v6 && maskLen > 48) return 'Row ' + (i + 1) + ': IPv6 prefix must be /48 or shorter';

        // Check non-routable ranges
        var nonRoutable = parsed.v6 ? NON_ROUTABLE_V6 : NON_ROUTABLE_V4;
        for (var j = 0; j < nonRoutable.length; j++) {
          var reserved = parseCIDR(nonRoutable[j].cidr);
          if (reserved && cidrOverlaps(parsed, reserved)) {
            return 'Row ' + (i + 1) + ': ' + cidr + ' is in a non-routable range (' + nonRoutable[j].cidr + ')';
          }
        }

        // Validate ASN
        if (!asnStr) return 'Row ' + (i + 1) + ': ASN is required';
        var asn = parseInt(asnStr, 10);
        if (isNaN(asn)) return 'Row ' + (i + 1) + ': Invalid ASN';
        if (asn < 1 || asn > 4294967295) return 'Row ' + (i + 1) + ': ASN must be between 1 and 4294967295';
        if ((asn >= 64512 && asn <= 65534) || (asn >= 4200000000 && asn <= 4294967294)) {
          return 'Row ' + (i + 1) + ': ASN ' + asn + ' is in a private/reserved range';
        }
      }

      // Check LOA
      var loaMode = document.querySelector('input[name="add-prefix-loa-mode"]:checked').value;
      if (loaMode === 'upload' && !addPrefixLoaDocumentId) {
        return 'Please upload a LOA document first, or select auto-generation';
      }
      if (loaMode === 'generate' && !addPrefixLoaDocumentId) {
        return 'Please generate the LOA, then upload the signed PDF.';
      }

      return null; // valid
    }

    async function validatePrefixRemote() {
      // First run client-side validation
      var clientError = validateNewPrefix();
      if (clientError) {
        var errEl = document.getElementById('add-prefix-error');
        errEl.textContent = clientError;
        errEl.classList.remove('hidden');
        return;
      }
      document.getElementById('add-prefix-error').classList.add('hidden');

      var btn = document.getElementById('add-prefix-validate-btn');
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner" style="width:14px;height:14px"></div> Validating...';

      try {
        // Validate all rows in parallel
        var promises = [];
        for (var i = 0; i < addPrefixRows.length; i++) {
          var row = addPrefixRows[i];
          var cidr = row.cidr.trim();
          var asn = parseInt(row.asn.trim(), 10);
          promises.push(
            fetch('/api/prefixes/validate-new', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ cidr: cidr, asn: asn, account_id: workflowAccountId() })
            }).then(function(r) { return r.json(); })
          );
        }

        var results = await Promise.all(promises);

        // Check for API errors
        var hasApiError = false;
        for (var i = 0; i < results.length; i++) {
          if (results[i].error) {
            var errEl = document.getElementById('add-prefix-error');
            errEl.textContent = (addPrefixRows.length > 1 ? 'Row ' + (i + 1) + ': ' : '') + results[i].error;
            errEl.classList.remove('hidden');
            hasApiError = true;
            break;
          }
        }
        if (hasApiError) return;

        // Store the first result for the auto-create flow
        if (results[0] && results[0].result) {
          addPrefixValidationResult = results[0].result;
        }

        if (addPrefixRows.length === 1 && results[0] && results[0].result) {
          // Single prefix: show detailed results
          renderValidationResults(results[0].result, parseInt(addPrefixRows[0].asn.trim(), 10));
        } else {
          // Multi-prefix: show per-row summary
          renderMultiValidationResults(results);
        }
      } catch (e) {
        var errEl = document.getElementById('add-prefix-error');
        errEl.textContent = 'Validation request failed: ' + e;
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg> Validate IRR / ROA';
      }
    }

    function renderValidationResults(result, asn) {
      var container = document.getElementById('add-prefix-validation-results');
      var badgeEl = document.getElementById('add-prefix-validation-badge');
      var detailsEl = document.getElementById('add-prefix-validation-details');

      var summary = result.summary;
      if (summary.ready && summary.warnings.length === 0) {
        badgeEl.innerHTML = '<span class="badge-valid">Ready</span>';
      } else if (summary.ready && summary.warnings.length > 0) {
        badgeEl.innerHTML = '<span class="badge-pending">Ready with warnings</span>';
      } else {
        badgeEl.innerHTML = '<span class="badge-invalid">Issues found</span>';
      }

      var html = '';

      // ROA section
      html += '<div style="padding:6px 0;border-bottom:1px solid var(--border)">';
      html += '<div class="flex items-center gap-2 mb-1">';
      html += '<span class="font-semibold" style="color:var(--text-strong)">RPKI / ROA</span>';
      if (result.roa.found && result.roa.matching_asn) {
        html += '<span class="badge-valid">Valid</span>';
      } else if (result.roa.found && !result.roa.matching_asn) {
        html += '<span class="badge-invalid">ASN mismatch</span>';
      } else {
        html += '<span class="badge-unknown">Not found</span>';
      }
      html += '</div>';
      if (result.roa.origins.length > 0) {
        for (var i = 0; i < result.roa.origins.length; i++) {
          var o = result.roa.origins[i];
          var rpkiCls = o.rpki_status.toLowerCase() === 'valid' ? 'badge-valid' : o.rpki_status.toLowerCase() === 'invalid' ? 'badge-invalid' : 'badge-unknown';
          html += '<div style="color:var(--text-primary)">Origin: AS' + o.asn + ' &mdash; <span class="' + rpkiCls + '">' + escHtml(o.rpki_status) + '</span>' + (o.prefix ? ' (' + escHtml(o.prefix) + ')' : '') + '</div>';
        }
      } else {
        html += '<div style="color:var(--muted)">No ROA entries found</div>';
      }
      html += '</div>';

      // IRR section (RIPEstat)
      html += '<div style="padding:6px 0;border-bottom:1px solid var(--border)">';
      html += '<div class="flex items-center gap-2 mb-1">';
      html += '<span class="font-semibold" style="color:var(--text-strong)">IRR Records</span>';
      if (result.irr.found && result.irr.matching_asn && result.irr.exact_match) {
        html += '<span class="badge-valid">Exact match</span>';
      } else if (result.irr.found && result.irr.matching_asn && !result.irr.exact_match) {
        html += '<span class="badge-pending">Parent coverage only</span>';
      } else if (result.irr.found && !result.irr.matching_asn) {
        html += '<span class="badge-invalid">ASN mismatch</span>';
      } else {
        html += '<span class="badge-unknown">Not found</span>';
      }
      html += '</div>';
      if (result.irr.records.length > 0) {
        for (var i = 0; i < result.irr.records.length; i++) {
          var r = result.irr.records[i];
          html += '<div style="color:var(--text-primary)">' + escHtml(r.prefix) + ' &mdash; origin: ' + escHtml(r.origin) + (r.source ? ' (' + escHtml(r.source) + ')' : '') + '</div>';
        }
        if (result.irr.found && !result.irr.exact_match) {
          html += '<div class="mt-1 text-[10px]" style="color:#eab308">An exact route object for this prefix will be created automatically during onboarding.</div>';
        }
      } else {
        html += '<div style="color:var(--muted)">No IRR route/route6 objects found</div>';
      }
      html += '</div>';

      // Summary messages
      var hasRirCreds = result.rir_credentials && result.rir_credentials.length > 0;
      var isCustomAsn = asn !== 13335;
      if (summary.errors.length > 0) {
        html += '<div style="padding:6px 0">';
        for (var i = 0; i < summary.errors.length; i++) {
          html += '<div style="color:#ef4444;margin-bottom:4px">&#10007; ' + escHtml(summary.errors[i]) + '</div>';
        }
        html += '</div>';
      }

      // BYO-ASN credential-aware messaging
      if (isCustomAsn && summary.ready) {
        html += '<div style="padding:6px 0">';
        if (hasRirCreds) {
          html += '<div style="color:#22c55e;margin-bottom:4px">&#10003; IRR records will be auto-created at ' + result.rir_credentials.map(function(r) { return r.rir.toUpperCase(); }).join(' / ') + ' after prefix creation using your saved API keys.</div>';
        } else {
          html += '<div style="color:var(--muted);margin-bottom:4px">Add RIR API keys in Account Settings to enable automatic IRR route and aut-num creation after prefix onboarding.</div>';
        }
        html += '</div>';
      } else if (summary.warnings.length > 0) {
        html += '<div style="padding:6px 0">';
        for (var i = 0; i < summary.warnings.length; i++) {
          html += '<div style="color:#eab308;margin-bottom:4px">&#9888; ' + escHtml(summary.warnings[i]) + '</div>';
        }
        html += '</div>';
      }

      // RPKI Portal link
      var rpkiCidr = addPrefixRows[0].cidr.trim();
      var rpkiPortalUrl = 'https://rpki.cloudflare.com/?view=validator&validateRoute=' + encodeURIComponent(asn + '_' + rpkiCidr);
      html += '<div style="padding-top:6px"><a href="' + rpkiPortalUrl + '" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="color:#F6821F;text-decoration:none;font-weight:500;font-size:11px">View on Cloudflare RPKI Portal &#8599;</a></div>';

      detailsEl.innerHTML = html;
      container.classList.remove('hidden');
    }

    function renderMultiValidationResults(results) {
      var container = document.getElementById('add-prefix-validation-results');
      var badgeEl = document.getElementById('add-prefix-validation-badge');
      var detailsEl = document.getElementById('add-prefix-validation-details');

      var allReady = true;
      var hasWarnings = false;
      for (var i = 0; i < results.length; i++) {
        if (results[i].result) {
          if (!results[i].result.summary.ready) allReady = false;
          if (results[i].result.summary.warnings.length > 0) hasWarnings = true;
        }
      }

      if (allReady && !hasWarnings) {
        badgeEl.innerHTML = '<span class="badge-valid">All ' + results.length + ' Ready</span>';
      } else if (allReady && hasWarnings) {
        badgeEl.innerHTML = '<span class="badge-pending">Ready with warnings</span>';
      } else {
        badgeEl.innerHTML = '<span class="badge-invalid">Issues found</span>';
      }

      var html = '';
      for (var i = 0; i < results.length; i++) {
        var row = addPrefixRows[i];
        var res = results[i].result;
        html += '<div style="padding:6px 0;' + (i < results.length - 1 ? 'border-bottom:1px solid var(--border)' : '') + '">';
        html += '<div class="flex items-center gap-2 mb-1">';
        html += '<span class="font-mono font-semibold" style="color:var(--text-strong)">' + escHtml(row.cidr.trim()) + '</span>';
        html += '<span class="text-cf-gray">AS' + escHtml(row.asn.trim()) + '</span>';

        if (res) {
          if (res.summary.ready && res.summary.warnings.length === 0) {
            html += '<span class="badge-valid">Ready</span>';
          } else if (res.summary.ready) {
            html += '<span class="badge-pending">Warnings</span>';
          } else {
            html += '<span class="badge-invalid">Issues</span>';
          }
        }
        html += '</div>';

        if (res) {
          // Compact ROA + IRR summary
          var roaLabel = res.roa.found ? (res.roa.matching_asn ? '<span class="badge-valid">ROA Valid</span>' : '<span class="badge-invalid">ROA Mismatch</span>') : '<span class="badge-unknown">No ROA</span>';
          var irrLabel = res.irr.found ? (res.irr.matching_asn ? (res.irr.exact_match ? '<span class="badge-valid">IRR Exact</span>' : '<span class="badge-pending">IRR Parent</span>') : '<span class="badge-invalid">IRR Mismatch</span>') : '<span class="badge-unknown">No IRR</span>';
          html += '<div class="flex items-center gap-2">' + roaLabel + ' ' + irrLabel + '</div>';

          // Show errors/warnings
          if (res.summary.errors.length > 0) {
            for (var j = 0; j < res.summary.errors.length; j++) {
              html += '<div class="text-[10px]" style="color:#ef4444">&#10007; ' + escHtml(res.summary.errors[j]) + '</div>';
            }
          }
          if (res.summary.warnings.length > 0) {
            for (var j = 0; j < res.summary.warnings.length; j++) {
              html += '<div class="text-[10px]" style="color:#eab308">&#9888; ' + escHtml(res.summary.warnings[j]) + '</div>';
            }
          }
        }
        html += '</div>';
      }
      detailsEl.innerHTML = html;
      container.classList.remove('hidden');
    }

    // Check if a CIDR falls within any existing onboarded prefix
    function findParentPrefix(cidr) {
      var parts = cidr.split('/');
      var ip = parts[0];
      var mask = parseInt(parts[1], 10);
      var isV6 = ip.indexOf(':') !== -1;

      for (var i = 0; i < allPrefixes.length; i++) {
        var p = allPrefixes[i];
        if (p._account_id !== workflowAccountId()) continue;
        var pParts = p.cidr.split('/');
        var pIp = pParts[0];
        var pMask = parseInt(pParts[1], 10);
        var pIsV6 = pIp.indexOf(':') !== -1;

        // Must be same address family and parent must have a shorter (or equal) mask
        if (isV6 !== pIsV6) continue;
        if (pMask >= mask && pMask !== mask) continue;
        if (pMask > mask) continue;

        // Check containment: the new prefix must fall within the parent
        if (isV6) {
          if (ipv6Contains(pIp, pMask, ip, mask)) return p;
        } else {
          if (ipv4Contains(pIp, pMask, ip, mask)) return p;
        }
      }
      return null;
    }

    function ipv4Contains(parentIp, parentMask, childIp, childMask) {
      if (childMask < parentMask) return false;
      var pNum = ipv4ToNum(parentIp);
      var cNum = ipv4ToNum(childIp);
      var maskBits = (0xFFFFFFFF << (32 - parentMask)) >>> 0;
      return (pNum & maskBits) === (cNum & maskBits);
    }

    function ipv4ToNum(ip) {
      var parts = ip.split('.');
      return ((parseInt(parts[0]) << 24) | (parseInt(parts[1]) << 16) | (parseInt(parts[2]) << 8) | parseInt(parts[3])) >>> 0;
    }

    function ipv6Contains(parentIp, parentMask, childIp, childMask) {
      if (childMask < parentMask) return false;
      var pBytes = ipv6ToBytes(parentIp);
      var cBytes = ipv6ToBytes(childIp);
      // Compare the first parentMask bits
      var fullBytes = Math.floor(parentMask / 8);
      for (var i = 0; i < fullBytes; i++) {
        if (pBytes[i] !== cBytes[i]) return false;
      }
      var remainingBits = parentMask % 8;
      if (remainingBits > 0) {
        var mask = (0xFF << (8 - remainingBits)) & 0xFF;
        if ((pBytes[fullBytes] & mask) !== (cBytes[fullBytes] & mask)) return false;
      }
      return true;
    }

    function ipv6ToBytes(ip) {
      // Expand :: and parse into 16 bytes
      var halves = ip.split('::');
      var left = halves[0] ? halves[0].split(':') : [];
      var right = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
      var groups = [];
      for (var i = 0; i < left.length; i++) groups.push(left[i]);
      var missing = 8 - left.length - right.length;
      for (var i = 0; i < missing; i++) groups.push('0');
      for (var i = 0; i < right.length; i++) groups.push(right[i]);
      var bytes = [];
      for (var i = 0; i < 8; i++) {
        var val = parseInt(groups[i] || '0', 16);
        bytes.push((val >> 8) & 0xFF);
        bytes.push(val & 0xFF);
      }
      return bytes;
    }

    // Returns an error message if onboarding the requested prefixes to the given
    // account is blocked by the BYOIP entitlement, or '' to allow. Fails open
    // (allows) when the entitlement is unavailable for the target account.
    function checkByoipLimit(accountId, requested) {
      var ent = accountId && byoipEntitlementByAccount[accountId];
      if (!ent || !ent.available) return '';
      if (ent.allowed === false) {
        return 'This account is not entitled to onboard BYOIP prefixes. Contact your Cloudflare account team.';
      }
      if (ent.max != null) {
        var current = typeof ent.current === 'number' ? ent.current : 0;
        if (current + requested > ent.max) {
          return 'Onboarding ' + requested + ' prefix(es) would exceed this account\\'s BYOIP prefix entitlement (' +
            current + ' of ' + ent.max + ' used). Contact your Cloudflare account team to raise the limit.';
        }
      }
      return '';
    }

    async function submitNewPrefix() {
      var clientError = validateNewPrefix();
      if (clientError) {
        var errEl = document.getElementById('add-prefix-error');
        errEl.textContent = clientError;
        errEl.classList.remove('hidden');
        return;
      }
      document.getElementById('add-prefix-error').classList.add('hidden');
      document.getElementById('add-prefix-batch-results').classList.add('hidden');

      // Commit any tag still typed in the input, then fold the chips into the description as #tags.
      var tagsInput = document.getElementById('add-prefix-tags-input');
      if (tagsInput && tagsInput.value) { addAddPrefixTag(tagsInput.value); tagsInput.value = ''; }
      var description = mergeTagsIntoDescription(document.getElementById('add-prefix-description').value.trim());
      var loaMode = document.querySelector('input[name="add-prefix-loa-mode"]:checked').value;
      var delegateLoaCreation = loaMode === 'delegate';

      // Build prefix list from rows
      var prefixes = [];
      for (var i = 0; i < addPrefixRows.length; i++) {
        prefixes.push({ cidr: addPrefixRows[i].cidr.trim(), asn: parseInt(addPrefixRows[i].asn.trim(), 10) });
      }

      // BYOIP entitlement gate — hard-block onboarding that is not permitted or
      // would exceed the account's prefix limit. Fails open when the entitlement
      // is unavailable (e.g. token lacks Account Read).
      var byoipError = checkByoipLimit(workflowAccountId(), prefixes.length);
      if (byoipError) {
        var byoipErrEl = document.getElementById('add-prefix-error');
        byoipErrEl.textContent = byoipError;
        byoipErrEl.classList.remove('hidden');
        return;
      }

      // Single prefix: check parent overlap
      if (prefixes.length === 1) {
        var parentPrefix = findParentPrefix(prefixes[0].cidr);
        if (parentPrefix) {
          var errEl = document.getElementById('add-prefix-error');
          errEl.innerHTML = 'This prefix falls within an existing parent prefix <strong>' + escHtml(parentPrefix.cidr) + '</strong>. ' +
            'Use the <strong>Add Child Prefix</strong> button on the parent prefix row to create it as a delegation. ' +
            '<a href="#" onclick="event.preventDefault();closeAddPrefixModal();openChildPrefixModal(\\\'' + escAttr(prefixKey(parentPrefix._account_id, parentPrefix.id)) + '\\\',\\\'' + escAttr(parentPrefix.cidr) + '\\\')" style="color:#F6821F;font-weight:500">Create child prefix now</a>';
          errEl.classList.remove('hidden');
          return;
        }
      }

      // Multi-prefix: check all for parent overlap
      if (prefixes.length > 1) {
        var overlaps = [];
        for (var i = 0; i < prefixes.length; i++) {
          var pp = findParentPrefix(prefixes[i].cidr);
          if (pp) overlaps.push(prefixes[i].cidr + ' (child of ' + pp.cidr + ')');
        }
        if (overlaps.length > 0) {
          var errEl = document.getElementById('add-prefix-error');
          errEl.textContent = 'These prefixes overlap existing parent prefixes and should be added as child prefixes instead: ' + overlaps.join(', ');
          errEl.classList.remove('hidden');
          return;
        }
      }

      // For single-prefix BYO-ASN: auto-run validation if not done yet
      if (prefixes.length === 1 && prefixes[0].asn !== 13335) {
        if (!addPrefixValidationResult) {
          try {
            var valResp = await fetch('/api/prefixes/validate-new', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ cidr: prefixes[0].cidr, asn: prefixes[0].asn, account_id: workflowAccountId() })
            });
            var valData = await valResp.json();
            if (valData.result) {
              addPrefixValidationResult = valData.result;
            }
          } catch (e) {
            // Validation fetch failed - continue anyway, the ensure flow will handle it
          }
        }
        if (addPrefixValidationResult && !addPrefixValidationResult.summary.ready) {
          var hasErrors = addPrefixValidationResult.summary.errors && addPrefixValidationResult.summary.errors.length > 0;
          if (hasErrors) {
            var accountId = workflowAccountId();
            showConfirm({ title: 'Validation issues', message: 'Validation found issues: ' + addPrefixValidationResult.summary.errors.join('; ') + '. Continue anyway?', confirmLabel: 'Continue', danger: true, onConfirm: function() { finishAddPrefix(prefixes, description, delegateLoaCreation, accountId); } });
            return;
          }
        }
      }

      finishAddPrefix(prefixes, description, delegateLoaCreation, workflowAccountId());
    }

    async function finishAddPrefix(prefixes, description, delegateLoaCreation, accountId) {
      var btn = document.getElementById('add-prefix-submit-btn');
      btn.disabled = true;
      var skipRirCb = document.getElementById('add-prefix-skip-rir');
      var skipRir = !!(skipRirCb && skipRirCb.checked);
      // Read the BYO-ASN validation choice before the modal is reset/closed.
      var asnModeEl = document.querySelector('input[name="add-prefix-asn-mode"]:checked');
      var asnMode = asnModeEl ? asnModeEl.value : 'new';
      // 'validated' ASN → only the route/route6 object; 'new' ASN → route + aut-num.
      var recordSelection = asnMode === 'validated' ? 'route' : 'both';
      var autnumCreateCb = document.getElementById('add-prefix-autnum-create');
      var createAutnumIfMissing = !autnumCreateCb || autnumCreateCb.checked;

      if (prefixes.length === 1) {
        // Single prefix: use existing endpoint for backward compatibility
        btn.textContent = 'Creating...';
        try {
          var postBody = {
            cidr: prefixes[0].cidr,
            asn: prefixes[0].asn,
            delegate_loa_creation: delegateLoaCreation,
            account_id: accountId
          };
          if (description) postBody.description = description;
          if (addPrefixLoaDocumentId) postBody.loa_document_id = addPrefixLoaDocumentId;

          var resp = await fetch('/api/prefixes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(postBody)
          });
          var data = await resp.json();
          if (data.ok) {
            // Save validation result before closeAddPrefixModal() nulls it
            var savedValidationResult = addPrefixValidationResult;
            closeAddPrefixModal();
            loadPrefixes();
            refreshActivityLog();

            // Determine if we should auto-create RIR records (BYO-ASN flow)
            var token = data.prefix ? data.prefix.ownership_validation_token : null;
            var prefixId = data.prefix ? data.prefix.id : null;
            var hasRirCreds = savedValidationResult && savedValidationResult.rir_credentials && savedValidationResult.rir_credentials.length > 0;
            var isByoAsn = prefixes[0].asn !== 13335;

            if (isByoAsn && skipRir) {
              // Dev/test: skip RIR record creation entirely, still trigger validation
              // so the operator can confirm Cloudflare validation does not pass.
              showPostCreationGuideSkipRir(prefixes[0].cidr, prefixes[0].asn, token, prefixId, accountId);
            } else if (isByoAsn && hasRirCreds) {
              // Auto-create flow: detect RIR, ensure route + aut-num, trigger validation
              var irrAlreadyExists = savedValidationResult && savedValidationResult.irr && savedValidationResult.irr.exact_match;
              showPostCreationGuideAutoCreate(prefixes[0].cidr, prefixes[0].asn, token, prefixId, irrAlreadyExists, savedValidationResult, accountId, recordSelection, createAutnumIfMissing);
            } else if (isByoAsn && token) {
              // Manual flow: show token and instructions
              showPostCreationGuide(prefixes[0].cidr, prefixes[0].asn, token, accountId, recordSelection);
            }
          } else {
            var errEl = document.getElementById('add-prefix-error');
            errEl.textContent = (data.error || 'Failed to create prefix') + (data.details ? ' (' + data.details + ')' : '');
            errEl.classList.remove('hidden');
          }
        } catch (e) {
          var errEl = document.getElementById('add-prefix-error');
          errEl.textContent = 'Request failed: ' + e;
          errEl.classList.remove('hidden');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Add Prefix';
        }
      } else {
        // Batch: use batch endpoint
        btn.textContent = 'Creating ' + prefixes.length + ' prefixes...';
        try {
          var batchBody = {
            prefixes: prefixes,
            delegate_loa_creation: delegateLoaCreation,
            account_id: accountId
          };
          if (description) batchBody.description = description;
          if (addPrefixLoaDocumentId) batchBody.loa_document_id = addPrefixLoaDocumentId;

          var resp = await fetch('/api/prefixes/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(batchBody)
          });
          var data = await resp.json();
          if (data.ok) {
            renderBatchResults(data.results, data.summary);
            loadPrefixes();
            refreshActivityLog();
          } else {
            var errEl = document.getElementById('add-prefix-error');
            errEl.textContent = data.error || 'Batch creation failed';
            errEl.classList.remove('hidden');
          }
        } catch (e) {
          var errEl = document.getElementById('add-prefix-error');
          errEl.textContent = 'Request failed: ' + e;
          errEl.classList.remove('hidden');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Add ' + prefixes.length + ' Prefixes';
        }
      }
    }

    function renderBatchResults(results, summary) {
      var container = document.getElementById('add-prefix-batch-results');
      var badgeEl = document.getElementById('add-prefix-batch-badge');
      var detailsEl = document.getElementById('add-prefix-batch-details');

      if (summary.failed === 0) {
        badgeEl.innerHTML = '<span class="badge-valid">' + summary.succeeded + '/' + summary.total + ' created</span>';
      } else if (summary.succeeded === 0) {
        badgeEl.innerHTML = '<span class="badge-invalid">All ' + summary.total + ' failed</span>';
      } else {
        badgeEl.innerHTML = '<span class="badge-pending">' + summary.succeeded + '/' + summary.total + ' created</span>';
      }

      var html = '';
      for (var i = 0; i < results.length; i++) {
        var r = results[i];
        if (r.ok) {
          html += '<div class="flex items-center gap-2" style="color:#22c55e"><span>&#10003;</span> <span class="font-mono text-[11px]">' + escHtml(r.cidr) + '</span> <span class="text-cf-gray">AS' + r.asn + '</span></div>';
        } else {
          html += '<div class="flex items-start gap-2" style="color:#ef4444"><span>&#10007;</span> <span class="font-mono text-[11px]">' + escHtml(r.cidr) + '</span> <span class="text-cf-gray">AS' + r.asn + '</span> <span class="text-[10px]">' + escHtml(r.error || 'Unknown error') + '</span></div>';
        }
      }
      detailsEl.innerHTML = html;
      container.classList.remove('hidden');
    }

    // ─── Post-Creation Guide ─────────────────────────────────────
    var postCreationState = { cidr: '', asn: 0, token: '', rir: '', rirSupported: false, accountId: '' };

    // Dev/test flow: deliberately skip writing the token to RIR records, then
    // trigger Cloudflare validation so the operator can confirm validation does
    // not pass when the registrar records are missing.
    async function showPostCreationGuideSkipRir(cidr, asn, token, prefixId, accountId) {
      if (!token && prefixId) {
        try {
          var prefixResp = await fetch('/api/prefixes/' + encodeURIComponent(prefixId) + '?account_id=' + encodeURIComponent(accountId));
          var prefixData = await prefixResp.json();
          if (prefixData.prefix) token = prefixData.prefix.ownership_validation_token || null;
        } catch (e) { /* ignore */ }
      }

      postCreationState = { cidr: cidr, asn: asn, token: token || '', rir: '', rirSupported: false, accountId: accountId };

      var html = '';
      html += '<div class="mb-3"><span class="badge-valid">Created</span> <span class="font-mono font-semibold" style="color:var(--text-strong)">' + escHtml(cidr) + '</span> (AS' + asn + ')</div>';
      html += '<div class="mb-3 p-2 rounded-lg border border-dashed border-yellow-500/40 text-[11px]" style="background:rgba(234,179,8,0.08);color:var(--text-primary)"><strong>Test mode:</strong> RIR record creation was skipped. No validation token was written to your route/route6 or aut-num objects. Cloudflare validation should therefore <strong>not</strong> pass.</div>';
      if (token) {
        html += '<div class="mb-2"><span class="text-[10px] font-semibold" style="color:var(--text-strong)">Validation Token:</span></div>';
        html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border font-mono text-[10px] mb-3" style="background:var(--card-bg)"><span class="flex-1 break-all">' + escHtml(token) + '</span>' + copyIcon(token) + '</div>';
      }

      html += '<div class="space-y-2">';
      html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border" style="opacity:0.7"><span class="badge-unknown" style="min-width:14px;text-align:center">&#8213;</span> <span class="text-xs">Skipped: add validation token to route/aut-num objects</span></div>';
      html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border"><span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">Cloudflare validates automatically (within ~10 min). Watch the prefix in the table &mdash; ownership/IRR states should stay <strong>non-valid</strong> since no records were created.</span></div>';
      html += '</div>';

      document.getElementById('post-creation-guide-body').innerHTML = html;
      document.getElementById('post-creation-guide-modal').classList.remove('hidden');

      loadPrefixes();
    }

    // Automated BYO-ASN flow: auto-create route, aut-num, then trigger validation.
    // recordSelection ('route' | 'both') and createAutnumIfMissing come from the
    // ASN-validation choice in the Add Prefix modal.
    async function showPostCreationGuideAutoCreate(cidr, asn, token, prefixId, irrAlreadyExists, savedValidationResult, accountId, recordSelection, createAutnumIfMissing) {
      // If token is missing, try to fetch it from the prefix details
      if (!token && prefixId) {
        try {
          var prefixResp = await fetch('/api/prefixes/' + encodeURIComponent(prefixId) + '?account_id=' + encodeURIComponent(accountId));
          var prefixData = await prefixResp.json();
          if (prefixData.prefix) {
            token = prefixData.prefix.ownership_validation_token || null;
          }
          console.log('[auto-create] fetched token from prefix:', token);
        } catch (e) {
          console.error('[auto-create] failed to fetch prefix details:', e);
        }
      }

      if (!token) {
        // Cannot proceed without a token - fall back to manual guide
        console.warn('[auto-create] No validation token available, falling back to manual guide');
        showPostCreationGuide(cidr, asn, '(token unavailable - check prefix details)', accountId, recordSelection);
        return;
      }

      // Normalize the per-onboarding selection (default to 'both' for safety).
      recordSelection = recordSelection === 'route' ? 'route' : 'both';
      createAutnumIfMissing = createAutnumIfMissing !== false;

      postCreationState = { cidr: cidr, asn: asn, token: token, rir: '', rirSupported: false, accountId: accountId };
      var routeType = cidr.indexOf(':') !== -1 ? 'route6' : 'route';

      var html = '';
      html += '<div class="mb-3"><span class="badge-valid">Created</span> <span class="font-mono font-semibold" style="color:var(--text-strong)">' + escHtml(cidr) + '</span> (AS' + asn + ')</div>';
      html += '<div class="mb-3"><strong>Validation Token:</strong></div>';
      html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border font-mono text-[10px] mb-3" style="background:var(--card-bg)"><span class="flex-1 break-all">' + escHtml(token) + '</span>' + copyIcon(token) + '</div>';
      html += '<div class="mb-3 text-[10px]" style="color:var(--muted)">Automating BYO-ASN onboarding steps...</div>';

      // Step indicators
      html += '<div class="space-y-2">';
      html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border" id="auto-step-detect"><div class="spinner" style="width:12px;height:12px"></div> <span class="text-xs">Detecting RIR...</span></div>';
      if (irrAlreadyExists) {
        html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border" id="auto-step-route"><span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">' + routeType + ' object already exists &mdash; adding validation token</span></div>';
      } else {
        html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border text-cf-gray" id="auto-step-route"><span class="text-xs">Add validation token to ' + routeType + ' object</span></div>';
      }
      html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border text-cf-gray" id="auto-step-autnum"><span class="text-xs">Add validation token to aut-num object</span></div>';
      html += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border text-cf-gray" id="auto-step-validate"><span class="text-xs">Cloudflare validation</span></div>';
      html += '</div>';

      // Fallback area for manual instructions if something fails
      html += '<div id="auto-fallback" class="hidden mt-3"></div>';

      document.getElementById('post-creation-guide-body').innerHTML = html;
      document.getElementById('post-creation-guide-modal').classList.remove('hidden');

      // Run the automated steps
      var anyFailed = false;
      var detectedRir = '';

      // Step 1: Detect RIR (try RDAP first, fall back to saved credentials)
      try {
        var r = await fetch('/api/rir/detect?prefix=' + encodeURIComponent(cidr));
        var d = await r.json();
        detectedRir = d.rir || '';
        postCreationState.rir = detectedRir;
        postCreationState.rirSupported = d.supported || false;

        if (d.supported) {
          document.getElementById('auto-step-detect').innerHTML = '<span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">RIR detected: <strong>' + escHtml(d.rir_name || detectedRir.toUpperCase()) + '</strong></span>';
        } else {
          // RDAP didn't return a supported RIR — try using saved credentials
          var credsFallback = savedValidationResult && savedValidationResult.rir_credentials ? savedValidationResult.rir_credentials : [];
          if (credsFallback.length > 0) {
            // Use the first saved credential's RIR
            detectedRir = credsFallback[0].rir.toLowerCase();
            postCreationState.rir = detectedRir;
            postCreationState.rirSupported = true;
            document.getElementById('auto-step-detect').innerHTML = '<span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">Using saved RIR API keys: <strong>' + escHtml(detectedRir.toUpperCase()) + '</strong></span>';
          } else {
            document.getElementById('auto-step-detect').innerHTML = '<span class="badge-invalid" style="min-width:14px;text-align:center">&#10007;</span> <span class="text-xs">RIR detected (' + escHtml(d.rir_name || 'unknown') + ') but automated creation not supported</span>';
            anyFailed = true;
          }
        }
      } catch (e) {
        // RDAP failed entirely — try using saved credentials
        var credsFallback2 = savedValidationResult && savedValidationResult.rir_credentials ? savedValidationResult.rir_credentials : [];
        if (credsFallback2.length > 0) {
          detectedRir = credsFallback2[0].rir.toLowerCase();
          postCreationState.rir = detectedRir;
          postCreationState.rirSupported = true;
          document.getElementById('auto-step-detect').innerHTML = '<span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">Using saved RIR API keys: <strong>' + escHtml(detectedRir.toUpperCase()) + '</strong></span>';
        } else {
          document.getElementById('auto-step-detect').innerHTML = '<span class="badge-invalid" style="min-width:14px;text-align:center">&#10007;</span> <span class="text-xs">RIR detection failed</span>';
          anyFailed = true;
        }
      }

      // Which registrar record(s) to update, per the onboarding ASN-validation choice.
      var doRoute = recordSelection !== 'autnum';
      var doAutnum = recordSelection !== 'route';
      // Hide the steps that this registrar's selection skips.
      if (!doRoute) {
        var skipRouteEl = document.getElementById('auto-step-route');
        if (skipRouteEl) skipRouteEl.style.display = 'none';
      }
      if (!doAutnum) {
        var skipAutnumEl = document.getElementById('auto-step-autnum');
        if (skipAutnumEl) skipAutnumEl.style.display = 'none';
      }

      // Step 2: Create or update route object with validation token
      if (!anyFailed && doRoute) {
        var routeAction = irrAlreadyExists ? 'update' : 'create';
        document.getElementById('auto-step-route').innerHTML = '<div class="spinner" style="width:12px;height:12px"></div> <span class="text-xs">Adding validation token to ' + routeType + ' at ' + detectedRir.toUpperCase() + '...</span>';
        try {
          var routeEndpoint = '/api/rir/ensure-route';
          var r = await fetch(routeEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              account_id: accountId,
              prefix: cidr,
              origin_asn: asn,
              validation_token: token,
              rir: detectedRir
            })
          });
          var d = await r.json();
          if (d.ok) {
            var routeVerb = d.action === 'created' ? 'Created' : d.action === 'already_present' ? 'Token already in' : 'Updated';
            document.getElementById('auto-step-route').innerHTML = '<span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">' + routeVerb + ' ' + routeType + ' at ' + detectedRir.toUpperCase() + '</span>';
          } else {
            document.getElementById('auto-step-route').innerHTML = '<span class="badge-invalid" style="min-width:14px;text-align:center">&#10007;</span> <span class="text-xs">' + routeType + ' failed: ' + escHtml(d.error || 'Unknown error') + '</span>';
            anyFailed = true;
          }
        } catch (e) {
          document.getElementById('auto-step-route').innerHTML = '<span class="badge-invalid" style="min-width:14px;text-align:center">&#10007;</span> <span class="text-xs">' + routeType + ' ' + routeAction + ' failed</span>';
          anyFailed = true;
        }
      }

      // Step 3: Update aut-num
      if (!anyFailed && doAutnum) {
        document.getElementById('auto-step-autnum').innerHTML = '<div class="spinner" style="width:12px;height:12px"></div> <span class="text-xs">Adding validation token to aut-num at ' + detectedRir.toUpperCase() + '...</span>';
        try {
          var r = await fetch('/api/rir/ensure-autnum', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              account_id: accountId,
              asn: asn,
              validation_token: token,
              rir: detectedRir,
              prefix: cidr,
              create_autnum_if_missing: createAutnumIfMissing
            })
          });
          var d = await r.json();
          if (d.ok) {
            var autnumVerb = d.action === 'created' ? 'Created' : d.action === 'already_present' ? 'Token already in' : 'Updated';
            document.getElementById('auto-step-autnum').innerHTML = '<span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">' + autnumVerb + ' aut-num (AS' + asn + ') at ' + detectedRir.toUpperCase() + '</span>';
          } else if (d.action === 'skipped') {
            // aut-num missing and not created (or unreadable) — not a hard failure.
            document.getElementById('auto-step-autnum').innerHTML = '<span class="badge-unknown" style="min-width:14px;text-align:center">&#8213;</span> <span class="text-xs">aut-num skipped: ' + escHtml(d.error || 'not created') + '</span>';
          } else {
            document.getElementById('auto-step-autnum').innerHTML = '<span class="badge-invalid" style="min-width:14px;text-align:center">&#10007;</span> <span class="text-xs">aut-num failed: ' + escHtml(d.error || 'Unknown error') + '</span>';
            anyFailed = true;
          }
        } catch (e) {
          document.getElementById('auto-step-autnum').innerHTML = '<span class="badge-invalid" style="min-width:14px;text-align:center">&#10007;</span> <span class="text-xs">aut-num update failed</span>';
          anyFailed = true;
        }
      }

      // Cloudflare automatically queues validation (RPKI, IRR, ownership) when the
      // prefix is created, so we don't trigger it ourselves — a redundant immediate
      // call would only run before the RIR changes have propagated. The operator
      // uses the "re-validate" button in the prefix table once records propagate.
      if (!anyFailed) {
        document.getElementById('auto-step-validate').innerHTML = '<span class="badge-valid" style="min-width:14px;text-align:center">&#10003;</span> <span class="text-xs">Cloudflare validates automatically (within ~10 min). Re-validate from the table once RIR changes propagate.</span>';
      }

      // Show fallback instructions if any step failed
      if (anyFailed) {
        var fb = document.getElementById('auto-fallback');
        var fbHtml = '<div class="p-3 rounded-lg border border-yellow-500/30" style="background:rgba(234,179,8,0.1)">';
        fbHtml += '<div class="text-red-500 font-semibold mb-1 text-[11px]">Some steps failed. Complete them manually:</div>';
        fbHtml += '<div class="text-[10px] space-y-1" style="color:var(--text-primary)">';
        fbHtml += '<div class="font-semibold">Validation Token:</div>';
        fbHtml += '<div class="flex items-center gap-2 p-2 rounded border border-cf-border font-mono" style="background:var(--input-bg);word-break:break-all"><span class="flex-1 break-all">' + escHtml(token) + '</span>' + copyIcon(token) + '</div>';
        if (doRoute) {
          fbHtml += '<div class="mt-2">Add to your <strong>' + routeType + '</strong> object:</div>';
          fbHtml += '<div class="relative p-2 pr-8 rounded border border-cf-border font-mono" style="background:var(--input-bg)">';
          fbHtml += '<code>' + routeType + ': ' + escHtml(cidr) + '<br>origin: AS' + asn + '<br>descr: cf-validation: ' + escHtml(token) + '</code>';
          fbHtml += copyBlockBtn();
          fbHtml += '</div>';
        }
        if (doAutnum) {
          fbHtml += '<div class="mt-2">Add to your <strong>aut-num</strong> object:</div>';
          fbHtml += '<div class="relative p-2 pr-8 rounded border border-cf-border font-mono" style="background:var(--input-bg)">';
          fbHtml += '<code>aut-num: AS' + asn + '<br>descr: cf-validation: ' + escHtml(token) + '</code>';
          fbHtml += copyBlockBtn();
          fbHtml += '</div>';
        }
        fbHtml += '<div class="mt-2">Then click <strong>re-validate</strong> on the prefix in the table.</div>';
        fbHtml += '</div></div>';
        fb.innerHTML = fbHtml;
        fb.classList.remove('hidden');
      }

      // Refresh prefix list to pick up any validation state changes
      loadPrefixes();
    }

    function showPostCreationGuide(cidr, asn, token, accountId, recordSelection) {
      postCreationState = { cidr: cidr, asn: asn, token: token, rir: '', rirSupported: false, accountId: accountId, recordSelection: recordSelection === 'route' ? 'route' : 'both' };
      var isCustomAsn = asn !== 13335;
      var routeType = cidr.indexOf(':') !== -1 ? 'route6' : 'route';

      var html = '';
      html += '<div class="mb-3"><span class="badge-valid">Created</span> <span class="font-mono font-semibold" style="color:var(--text-strong)">' + escHtml(cidr) + '</span> (AS' + asn + ')</div>';
      html += '<div class="mb-2"><span class="text-[10px] font-semibold" style="color:var(--text-strong)">Validation Token:</span></div>';
      html += '<div class="flex items-center gap-2 mb-3 p-2 rounded-lg border border-cf-border font-mono text-[11px]" style="background:var(--input-bg);word-break:break-all"><span class="flex-1 break-all">' + escHtml(token) + '</span>' + copyIcon(token) + '</div>';
      html += '<div id="pcg-rir-detect" class="mb-3 text-[10px] text-cf-gray"><span class="animate-pulse">Detecting RIR...</span></div>';
      html += '<div class="font-semibold mb-2" style="color:var(--text-strong)">Next Steps: Complete Ownership Validation</div>';

      if (isCustomAsn) {
        // Step 1: Route object
        html += '<div class="space-y-3">';
        html += '<div id="pcg-step-route" class="p-3 rounded-lg border border-cf-border" style="background:var(--input-bg)">';
        html += '<div class="font-semibold mb-1" style="color:var(--text-strong)">Step 1: Add validation token to ' + routeType + ' object</div>';
        html += '<div class="relative p-2 pr-8 rounded border border-cf-border font-mono text-[10px] mb-2" style="background:var(--card-bg)">';
        html += '<code>' + routeType + ': ' + escHtml(cidr) + '<br>';
        html += 'origin: AS' + asn + '<br>';
        html += 'descr: cf-validation: ' + escHtml(token) + '</code>';
        html += copyBlockBtn();
        html += '</div>';
        html += '<div id="pcg-route-actions"></div>';
        html += '<div id="pcg-route-status" class="mt-1"></div>';
        html += '</div>';

        // Step 2: aut-num object
        html += '<div id="pcg-step-autnum" class="p-3 rounded-lg border border-cf-border" style="background:var(--input-bg)">';
        html += '<div class="font-semibold mb-1" style="color:var(--text-strong)">Step 2: Add validation token to aut-num object</div>';
        html += '<div class="relative p-2 pr-8 rounded border border-cf-border font-mono text-[10px] mb-2" style="background:var(--card-bg)">';
        html += '<code>aut-num: AS' + asn + '<br>';
        html += 'descr: cf-validation: ' + escHtml(token) + '</code>';
        html += copyBlockBtn();
        html += '</div>';
        html += '<div id="pcg-autnum-actions"></div>';
        html += '<div id="pcg-autnum-status" class="mt-1"></div>';
        html += '</div>';

        // Step 3: Re-validate
        html += '<div class="p-3 rounded-lg border border-cf-border" style="background:var(--input-bg)">';
        html += '<div class="font-semibold mb-1" style="color:var(--text-strong)">Step 3: Validate</div>';
        html += '<div class="text-[10px]">Wait for RIR changes to propagate, then click the <strong>re-validate</strong> button on the prefix in the table.</div>';
        html += '</div>';

        // Validation states info
        html += '<div class="p-2 rounded-lg border border-yellow-500/30" style="background:rgba(234,179,8,0.1)">';
        html += '<div class="text-red-500 font-semibold mb-1 text-[11px]">BYO-ASN requires all four validation states:</div>';
        html += '<div class="text-[10px] space-y-0.5">';
        html += '<div>&bull; <strong>irr_validation_state</strong> &mdash; exact route/route6 with correct origin</div>';
        html += '<div>&bull; <strong>rpki_validation_state</strong> &mdash; valid ROA authorizing your ASN</div>';
        html += '<div>&bull; <strong>ownership_validation_state</strong> &mdash; token in route/route6 object</div>';
        html += '<div>&bull; <strong>asn_ownership_validation_state</strong> &mdash; token in aut-num object</div>';
        html += '</div></div>';

        html += '<div class="text-[10px]" style="color:var(--muted)">ASN ownership is proven once per account. Each additional prefix needs its own prefix and RPKI validation.</div>';
        html += '</div>';
      } else {
        // Cloudflare ASN flow
        html += '<div class="space-y-3">';
        html += '<div class="p-3 rounded-lg border border-cf-border" style="background:var(--input-bg)">';
        html += '<div class="font-semibold mb-1" style="color:var(--text-strong)">Step 1: Add validation token to ' + routeType + ' object</div>';
        html += '<div class="relative p-2 pr-8 rounded border border-cf-border font-mono text-[10px] mb-2" style="background:var(--card-bg)">';
        html += '<code>' + routeType + ': ' + escHtml(cidr) + '<br>';
        html += 'origin: AS' + asn + '<br>';
        html += 'descr: cf-validation: ' + escHtml(token) + '</code>';
        html += copyBlockBtn();
        html += '</div>';
        html += '<div id="pcg-route-actions"></div>';
        html += '<div id="pcg-route-status" class="mt-1"></div>';
        html += '</div>';

        html += '<div class="p-3 rounded-lg border border-cf-border" style="background:var(--input-bg)">';
        html += '<div class="font-semibold mb-1" style="color:var(--text-strong)">Step 2: Validate</div>';
        html += '<div class="text-[10px]">Wait for changes to propagate, then click the <strong>re-validate</strong> button on the prefix in the table.</div>';
        html += '<div class="mt-1 text-[10px]" style="color:var(--muted)">Cloudflare manages IRR and ROA records for ASN 13335. You only need to prove ownership.</div>';
        html += '</div>';
        html += '</div>';
      }

      document.getElementById('post-creation-guide-body').innerHTML = html;
      document.getElementById('post-creation-guide-modal').classList.remove('hidden');

      // Auto-detect RIR
      detectRirAndRenderActions(cidr, asn, token);
    }

    async function detectRirAndRenderActions(cidr, asn, token) {
      var detectEl = document.getElementById('pcg-rir-detect');
      try {
        var r = await fetch('/api/rir/detect?prefix=' + encodeURIComponent(cidr));
        var data = await r.json();
        postCreationState.rir = data.rir || '';
        postCreationState.rirSupported = data.supported || false;

        if (data.rir && data.supported) {
          detectEl.innerHTML = '<span class="badge-valid">' + escHtml(data.rir_name || data.rir.toUpperCase()) + '</span> detected &mdash; automated creation available';
        } else if (data.rir) {
          detectEl.innerHTML = '<span class="badge-warning">' + escHtml(data.rir_name || data.rir.toUpperCase()) + '</span> detected &mdash; automated creation not available for this RIR';
        } else {
          detectEl.innerHTML = '<span class="text-cf-gray">Could not detect RIR</span>';
        }
      } catch (e) {
        detectEl.innerHTML = '<span class="text-cf-gray">RIR detection failed</span>';
      }

      // Honor the per-onboarding validation-record selection: an already-validated
      // ASN ('route') only needs the route/route6 object, so hide the aut-num step.
      if (postCreationState.recordSelection === 'route') {
        var hideAutnum = document.getElementById('pcg-step-autnum');
        if (hideAutnum) hideAutnum.style.display = 'none';
      }

      renderRirActionButtons(cidr, asn, token);
    }

    function renderRirActionButtons(cidr, asn, token) {
      var rir = postCreationState.rir;
      var supported = postCreationState.rirSupported;

      // Route object actions
      var routeEl = document.getElementById('pcg-route-actions');
      if (routeEl) {
        var html = '';
        if (supported) {
          html += '<button onclick="pcgCreateRoute()" id="pcg-route-btn" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">';
          html += 'Add token to ' + (cidr.indexOf(':') !== -1 ? 'route6' : 'route') + ' at ' + rir.toUpperCase();
          html += '</button>';
        }
        // Inline credential fallback
        html += '<div class="mt-2">';
        html += '<details class="text-[10px]"><summary class="cursor-pointer text-cf-gray hover:text-cf-orange">' + (supported ? 'Or use different API keys' : 'Enter RIR API keys to create automatically') + '</summary>';
        html += '<div class="mt-1 flex gap-2 items-end flex-wrap">';
        html += '<div><label class="block text-[10px] text-cf-gray">RIR</label><select id="pcg-route-rir" class="px-2 py-1 rounded border border-cf-border bg-cf-dark text-[11px] text-white">';
        html += '<option value="arin"' + (rir === 'arin' ? ' selected' : '') + '>ARIN</option>';
        html += '<option value="ripe"' + (rir === 'ripe' ? ' selected' : '') + '>RIPE</option>';
        html += '</select></div>';
        html += '<div><label class="block text-[10px] text-cf-gray">API Key</label><div class="secret-wrap"><input id="pcg-route-apikey" type="password" class="px-2 py-1 rounded border border-cf-border bg-cf-dark text-[11px] text-white w-40" placeholder="API key">' + secretEyeHtml('') + '</div></div>';
        html += '<div><label class="block text-[10px] text-cf-gray">Org ID</label><input id="pcg-route-mnt" type="text" class="px-2 py-1 rounded border border-cf-border bg-cf-dark text-[11px] text-white w-28" placeholder="e.g. DC-403"></div>';
        html += '<button onclick="pcgCreateRouteInline()" class="px-2 py-1 bg-cf-orange text-white text-[10px] font-medium rounded hover:bg-orange-600">Submit</button>';
        html += '</div></details></div>';
        routeEl.innerHTML = html;
      }

      // aut-num actions (BYO-ASN only)
      var autnumEl = document.getElementById('pcg-autnum-actions');
      if (autnumEl) {
        var html = '';
        if (supported) {
          html += '<button onclick="pcgUpdateAutnum()" id="pcg-autnum-btn" class="px-3 py-1.5 bg-cf-orange text-white text-xs font-medium rounded-lg hover:bg-orange-600 transition">';
          html += 'Add token to aut-num at ' + rir.toUpperCase();
          html += '</button>';
        }
        html += '<div class="mt-2">';
        html += '<details class="text-[10px]"><summary class="cursor-pointer text-cf-gray hover:text-cf-orange">' + (supported ? 'Or use different API keys' : 'Enter RIR API keys to update automatically') + '</summary>';
        html += '<div class="mt-1 flex gap-2 items-end flex-wrap">';
        html += '<div><label class="block text-[10px] text-cf-gray">RIR</label><select id="pcg-autnum-rir" class="px-2 py-1 rounded border border-cf-border bg-cf-dark text-[11px] text-white">';
        html += '<option value="arin"' + (rir === 'arin' ? ' selected' : '') + '>ARIN</option>';
        html += '<option value="ripe"' + (rir === 'ripe' ? ' selected' : '') + '>RIPE</option>';
        html += '</select></div>';
        html += '<div><label class="block text-[10px] text-cf-gray">API Key</label><div class="secret-wrap"><input id="pcg-autnum-apikey" type="password" class="px-2 py-1 rounded border border-cf-border bg-cf-dark text-[11px] text-white w-40" placeholder="API key">' + secretEyeHtml('') + '</div></div>';
        html += '<div><label class="block text-[10px] text-cf-gray">Org ID</label><input id="pcg-autnum-mnt" type="text" class="px-2 py-1 rounded border border-cf-border bg-cf-dark text-[11px] text-white w-28" placeholder="e.g. DC-403"></div>';
        html += '<button onclick="pcgUpdateAutnumInline()" class="px-2 py-1 bg-cf-orange text-white text-[10px] font-medium rounded hover:bg-orange-600">Submit</button>';
        html += '</div></details></div>';
        autnumEl.innerHTML = html;
      }
    }

    // Create route object using saved credentials
    async function pcgCreateRoute() {
      var btn = document.getElementById('pcg-route-btn');
      var statusEl = document.getElementById('pcg-route-status');
      if (btn) { btn.disabled = true; btn.textContent = 'Creating...'; }
      statusEl.innerHTML = '<span class="text-cf-gray text-[10px] animate-pulse">Sending to ' + postCreationState.rir.toUpperCase() + '...</span>';

      var r = await fetch('/api/rir/ensure-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: postCreationState.accountId,
          prefix: postCreationState.cidr,
          origin_asn: postCreationState.asn,
          validation_token: postCreationState.token,
          rir: postCreationState.rir
        })
      });
      var data = await r.json();
      if (data.ok) {
        statusEl.innerHTML = '<span class="badge-valid">Route object created</span>';
        if (btn) { btn.textContent = 'Done'; btn.className = btn.className.replace('bg-cf-orange', 'bg-green-600').replace('hover:bg-orange-600', ''); }
      } else {
        statusEl.innerHTML = '<span class="badge-invalid">' + escHtml(data.error || 'Failed') + '</span>' + (data.details ? '<div class="text-[10px] text-cf-gray mt-1">' + escHtml(data.details) + '</div>' : '');
        if (btn) { btn.disabled = false; btn.textContent = 'Retry'; }
      }
    }

    // Create route object using inline credentials
    async function pcgCreateRouteInline() {
      var rir = document.getElementById('pcg-route-rir').value;
      var apiKey = document.getElementById('pcg-route-apikey').value.trim();
      var mnt = document.getElementById('pcg-route-mnt').value.trim();
      var statusEl = document.getElementById('pcg-route-status');
      if (!apiKey) { showInlineMsg('pcg-route-status', 'API key is required.', 'error'); return; }
      if (rir === 'ripe' && !mnt) { showInlineMsg('pcg-route-status', 'RIPE requires a maintainer (mnt-by).', 'error'); return; }

      statusEl.innerHTML = '<span class="text-cf-gray text-[10px] animate-pulse">Creating at ' + rir.toUpperCase() + '...</span>';

      var r = await fetch('/api/rir/ensure-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: postCreationState.accountId,
          prefix: postCreationState.cidr,
          origin_asn: postCreationState.asn,
          validation_token: postCreationState.token,
          rir: rir,
          api_key: apiKey,
          maintainer: mnt
        })
      });
      var data = await r.json();
      if (data.ok) {
        statusEl.innerHTML = '<span class="badge-valid">Route object created at ' + rir.toUpperCase() + '</span>';
      } else {
        statusEl.innerHTML = '<span class="badge-invalid">' + escHtml(data.error || 'Failed') + '</span>' + (data.details ? '<div class="text-[10px] text-cf-gray mt-1">' + escHtml(data.details) + '</div>' : '');
      }
    }

    // Update aut-num using saved credentials
    async function pcgUpdateAutnum() {
      var btn = document.getElementById('pcg-autnum-btn');
      var statusEl = document.getElementById('pcg-autnum-status');
      if (btn) { btn.disabled = true; btn.textContent = 'Updating...'; }
      statusEl.innerHTML = '<span class="text-cf-gray text-[10px] animate-pulse">Updating aut-num at ' + postCreationState.rir.toUpperCase() + '...</span>';

      var r = await fetch('/api/rir/ensure-autnum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: postCreationState.accountId,
          asn: postCreationState.asn,
          validation_token: postCreationState.token,
          rir: postCreationState.rir
        })
      });
      var data = await r.json();
      if (data.ok) {
        statusEl.innerHTML = '<span class="badge-valid">aut-num updated</span>' + (data.details ? '<span class="text-[10px] text-cf-gray ml-1">' + escHtml(data.details) + '</span>' : '');
        if (btn) { btn.textContent = 'Done'; btn.className = btn.className.replace('bg-cf-orange', 'bg-green-600').replace('hover:bg-orange-600', ''); }
      } else {
        statusEl.innerHTML = '<span class="badge-invalid">' + escHtml(data.error || 'Failed') + '</span>' + (data.details ? '<div class="text-[10px] text-cf-gray mt-1">' + escHtml(data.details) + '</div>' : '');
        if (btn) { btn.disabled = false; btn.textContent = 'Retry'; }
      }
    }

    // Update aut-num using inline credentials
    async function pcgUpdateAutnumInline() {
      var rir = document.getElementById('pcg-autnum-rir').value;
      var apiKey = document.getElementById('pcg-autnum-apikey').value.trim();
      var mnt = document.getElementById('pcg-autnum-mnt').value.trim();
      var statusEl = document.getElementById('pcg-autnum-status');
      if (!apiKey) { showInlineMsg('pcg-autnum-status', 'API key is required.', 'error'); return; }

      statusEl.innerHTML = '<span class="text-cf-gray text-[10px] animate-pulse">Updating aut-num at ' + rir.toUpperCase() + '...</span>';

      var r = await fetch('/api/rir/ensure-autnum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: postCreationState.accountId,
          asn: postCreationState.asn,
          validation_token: postCreationState.token,
          rir: rir,
          api_key: apiKey,
          maintainer: mnt
        })
      });
      var data = await r.json();
      if (data.ok) {
        statusEl.innerHTML = '<span class="badge-valid">aut-num updated at ' + rir.toUpperCase() + '</span>' + (data.details ? '<span class="text-[10px] text-cf-gray ml-1">' + escHtml(data.details) + '</span>' : '');
      } else {
        statusEl.innerHTML = '<span class="badge-invalid">' + escHtml(data.error || 'Failed') + '</span>' + (data.details ? '<div class="text-[10px] text-cf-gray mt-1">' + escHtml(data.details) + '</div>' : '');
      }
    }

    function closePostCreationGuide() {
      document.getElementById('post-creation-guide-modal').classList.add('hidden');
    }

    // ─── RDAP Whois Tooltip ────────────────────────────────────────
    async function showRdap(cidr, el) {
      var tipEl = el.querySelector('.rdap-tip');
      if (!tipEl) return;
      if (rdapCache[cidr]) {
        tipEl.innerHTML = formatRdap(rdapCache[cidr]);
        positionTooltip(el, tipEl);
        return;
      }
      tipEl.innerHTML = '<div class="rdap-row"><span class="rdap-label">Loading...</span></div>';
      positionTooltip(el, tipEl);
      try {
        var resp = await fetch('/api/rdap?prefix=' + encodeURIComponent(cidr));
        var data = await resp.json();
        if (data.result) {
          rdapCache[cidr] = data.result;
          tipEl.innerHTML = formatRdap(data.result);
        } else {
          tipEl.innerHTML = '<div class="rdap-row"><span class="rdap-val" style="color:#ef4444">Lookup failed</span></div>';
        }
        positionTooltip(el, tipEl);
      } catch (e) {
        tipEl.innerHTML = '<div class="rdap-row"><span class="rdap-val" style="color:#ef4444">Lookup failed</span></div>';
        positionTooltip(el, tipEl);
      }
    }

    function formatRdap(r) {
      var rows = [];
      if (r.name) rows.push('<div class="rdap-row"><span class="rdap-label">Name</span><span class="rdap-val">' + escHtml(r.name) + '</span></div>');
      if (r.org) rows.push('<div class="rdap-row"><span class="rdap-label">Org</span><span class="rdap-val">' + escHtml(r.org) + '</span></div>');
      if (r.country) rows.push('<div class="rdap-row"><span class="rdap-label">Country</span><span class="rdap-val">' + escHtml(r.country) + '</span></div>');
      if (r.rir) rows.push('<div class="rdap-row"><span class="rdap-label">RIR</span><span class="rdap-val">' + escHtml(r.rir) + '</span></div>');
      if (r.allocated) rows.push('<div class="rdap-row"><span class="rdap-label">Allocated</span><span class="rdap-val">' + escHtml(r.allocated) + '</span></div>');
      if (r.range) rows.push('<div class="rdap-row"><span class="rdap-label">Range</span><span class="rdap-val font-mono" style="font-size:10px">' + escHtml(r.range) + '</span></div>');
      return rows.length > 0 ? rows.join('') : '<div class="rdap-row"><span class="rdap-val">No data</span></div>';
    }

    // ─── RPKI Details Hover ──────────────────────────────────────
    async function showRpkiDetails(cidr, state, accountId, el) {
      var tipEl = el.querySelector('.validation-tip');
      if (!tipEl) return;
      var cacheKey = accountId + '::' + cidr;
      if (rpkiCache[cacheKey]) {
        tipEl.innerHTML = formatRpkiDetails(rpkiCache[cacheKey], state, cidr);
        positionTooltip(el, tipEl);
        return;
      }
      tipEl.innerHTML = '<div class="rdap-row"><span class="rdap-label">Loading ROA data...</span></div>';
      positionTooltip(el, tipEl);
      try {
        var resp = await fetch('/api/rpki?prefix=' + encodeURIComponent(cidr) + '&account_id=' + encodeURIComponent(accountId));
        var data = await resp.json();
        if (data.result) {
          rpkiCache[cacheKey] = data.result;
          tipEl.innerHTML = formatRpkiDetails(data.result, state, cidr);
        } else {
          tipEl.innerHTML = formatRpkiDetails(null, state, cidr);
        }
        positionTooltip(el, tipEl);
      } catch (e) {
        tipEl.innerHTML = formatRpkiDetails(null, state, cidr);
        positionTooltip(el, tipEl);
      }
    }

    function formatRpkiDetails(result, state, cidr) {
      var rows = [];
      // Static explanation of validation state
      var stateText = validationTooltipText(state, 'rpki');
      rows.push('<div style="margin-bottom:6px">' + stateText + '</div>');

      if (result && result.prefix_origins && result.prefix_origins.length > 0) {
        rows.push('<div style="border-top:1px solid var(--border);padding-top:6px;margin-top:2px">');
        rows.push('<div style="font-weight:600;margin-bottom:4px;color:var(--text-strong)">Live ROA Data</div>');
        for (var i = 0; i < result.prefix_origins.length; i++) {
          var po = result.prefix_origins[i];
          var rpkiBadgeClass = po.rpki_validation === 'VALID' || po.rpki_validation === 'valid' ? 'badge-valid' :
            po.rpki_validation === 'INVALID' || po.rpki_validation === 'invalid' ? 'badge-invalid' : 'badge-unknown';
          var rpkiLabel = po.rpki_validation || 'unknown';
          rows.push('<div class="rdap-row" style="margin-bottom:2px"><span class="rdap-label">Origin</span><span class="rdap-val">AS' + po.origin + '</span></div>');
          rows.push('<div class="rdap-row" style="margin-bottom:2px"><span class="rdap-label">Prefix</span><span class="rdap-val font-mono" style="font-size:10px">' + escHtml(po.prefix) + '</span></div>');
          rows.push('<div class="rdap-row" style="margin-bottom:2px"><span class="rdap-label">RPKI</span><span class="' + rpkiBadgeClass + '" style="font-size:10px">' + escHtml(rpkiLabel) + '</span></div>');
          rows.push('<div class="rdap-row" style="margin-bottom:4px"><span class="rdap-label">Peers</span><span class="rdap-val">' + po.peer_count + (result.total_peers ? ' / ' + result.total_peers : '') + '</span></div>');
          if (i < result.prefix_origins.length - 1) {
            rows.push('<div style="border-top:1px solid var(--border);margin:4px 0"></div>');
          }
        }
        rows.push('</div>');
      } else if (result) {
        rows.push('<div style="border-top:1px solid var(--border);padding-top:6px;margin-top:2px;color:var(--muted)">No ROA entries found in global routing tables.</div>');
      }

      // Link to RPKI Portal with pre-populated ASN and prefix
      var rpkiPortalHref = 'https://rpki.cloudflare.com/';
      if (result && result.prefix_origins && result.prefix_origins.length > 0 && result.prefix_origins[0].origin) {
        rpkiPortalHref += '?view=validator&validateRoute=' + encodeURIComponent(result.prefix_origins[0].origin + '_' + cidr);
      } else if (cidr) {
        rpkiPortalHref += '?view=validator&prefix=' + encodeURIComponent(cidr);
      }
      rows.push('<div style="border-top:1px solid var(--border);padding-top:6px;margin-top:6px"><a href="' + rpkiPortalHref + '" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="color:#F6821F;text-decoration:none;font-weight:500;font-size:11px">View on Cloudflare RPKI Portal &#8599;</a></div>');

      return rows.join('');
    }

    // ─── Prefix Re-validation ─────────────────────────────────────
    async function revalidatePrefix(rowKey) {
      var prefix = prefixByKey(rowKey);
      if (!prefix) return;
      var prefixId = prefix.id;
      var btn = event.target.closest('button');
      if (btn) btn.disabled = true;
      try {
        var resp = await fetch('/api/prefixes/' + encodeURIComponent(prefixId) + '/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account_id: prefix._account_id })
        });
        var data = await resp.json();
        if (data.ok) {
          loadPrefixes();
          refreshActivityLog();
        } else {
          showInlineMsg('prefix-msg', 'Validation failed: ' + (data.error || 'Unknown error'), 'error');
        }
      } catch (e) {
        showInlineMsg('prefix-msg', 'Validation request failed: ' + e.message, 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    // ─── Looking Glass ────────────────────────────────────────────
    var lgState = {
      result: null,
      prefix: '',
      accountId: '',
      isIPv6: false,
      asnInfoMap: {},
      rpkiMap: {},
      originAsns: new Set(),
      taintedAsns: new Set(),
      showTier1: true,
      filterAsn: '',
      showRpkiValid: true,
      showRpkiInvalid: true,
      filterCollector: '',
      showVisibility: false,
      ripestatVisibility: null,
      showRoutes: false,
      expandedCollectors: {},
      refreshInterval: null,
      refreshCountdown: 0,
      refreshSeconds: 30,
      // SVG pan/zoom state
      viewBox: { x: 0, y: 0, w: 800, h: 400 },
      baseViewBox: { x: 0, y: 0, w: 800, h: 400 },
      isPanning: false,
      panStart: { x: 0, y: 0 },
      panVBStart: { x: 0, y: 0 }
    };

    // Tier-1 ASes
    var TIER1_IPV4 = [6762, 12956, 2914, 3356, 6453, 1239, 701, 6461, 3257, 1299, 3491, 7018, 3320, 5511, 6830, 174];
    var TIER1_IPV6 = TIER1_IPV4.concat([6939]);
    var TIER1_ALL_SET = {};
    TIER1_IPV4.concat([6939]).forEach(function(a) { TIER1_ALL_SET[a] = true; });

    function lgTier1Set() { return lgState.isIPv6 ? TIER1_IPV6 : TIER1_IPV4; }

    function lgIsTier1(asn) { var s = lgTier1Set(); for (var i=0;i<s.length;i++) if (s[i]===asn) return true; return false; }

    function lgTruncatePath(path) {
      var s = lgTier1Set();
      for (var i = 0; i < path.length; i++) {
        for (var j=0;j<s.length;j++) { if (s[j]===path[i]) return path.slice(i); }
      }
      return path;
    }

    function lgPathReachesTier1(path) {
      var s = lgTier1Set();
      for (var i=0;i<path.length;i++) for (var j=0;j<s.length;j++) if (s[j]===path[i]) return true;
      return false;
    }

    function lgCleanPath(path) {
      if (!path || path.length === 0) return [];
      var c = [path[0]];
      for (var i=1;i<path.length;i++) if (path[i]!==path[i-1]) c.push(path[i]);
      return c;
    }

    function lgCountryFlag(code) {
      if (!code || code.length !== 2) return '';
      var u = code.toUpperCase();
      return String.fromCodePoint(0x1F1E6 + u.charCodeAt(0) - 65) + String.fromCodePoint(0x1F1E6 + u.charCodeAt(1) - 65);
    }

    function lgGetName(asn) {
      var info = lgState.asnInfoMap[asn];
      if (!info) return '';
      var name = info.org_name || info.as_name || '';
      if (TIER1_ALL_SET[asn]) return name.split(/\\s+/)[0] || name;
      return name.length > 16 ? name.substring(0, 15) + '\\u2026' : name;
    }

    function lgRelativeTime(ts) {
      if (!ts) return '\\u2014';
      var diff = (Date.now() - new Date(ts).getTime()) / 1000;
      if (diff < 0) return 'just now';
      if (diff < 60) return Math.floor(diff) + 's ago';
      if (diff < 3600) return Math.floor(diff/60) + 'm ago';
      if (diff < 86400) return Math.floor(diff/3600) + 'h ago';
      return Math.floor(diff/86400) + 'd ago';
    }

    function lgGetFilteredRoutes() {
      var routes = lgState.result ? lgState.result.routes : [];
      return routes.filter(function(r) {
        if (!r.as_path || r.as_path.length === 0) return false;
        if (lgState.filterCollector && r.collector !== lgState.filterCollector) return false;
        if (lgState.filterAsn) {
          var fa = parseInt(lgState.filterAsn);
          if (!isNaN(fa) && r.as_path.indexOf(fa) === -1) return false;
        }
        var origin = r.as_path[r.as_path.length - 1];
        var rpki = lgState.rpkiMap[origin];
        if (rpki === 'valid' && !lgState.showRpkiValid) return false;
        if (rpki === 'invalid' && !lgState.showRpkiInvalid) return false;
        return true;
      });
    }

    function lgGetProcessedPaths(filtered) {
      var result = [];
      for (var i = 0; i < filtered.length; i++) {
        var cleaned = lgCleanPath(filtered[i].as_path);
        if (lgState.showTier1) {
          // In Tier-1 mode, only include paths that reach a Tier-1 AS,
          // and truncate them at the first Tier-1 (from collector side)
          if (lgPathReachesTier1(cleaned)) {
            result.push(lgTruncatePath(cleaned));
          }
          // Skip paths that don't reach Tier-1 entirely
        } else {
          result.push(cleaned);
        }
      }
      return result;
    }

    // Check if tier-1 truncation produces empty result or misses filtered ASN
    function lgShouldForceFullPaths(filtered) {
      if (filtered.length === 0) return false;
      var hasTier1 = false;
      for (var i=0;i<filtered.length;i++) {
        if (lgPathReachesTier1(lgCleanPath(filtered[i].as_path))) { hasTier1 = true; break; }
      }
      if (!hasTier1) return true;
      if (lgState.filterAsn) {
        var fa = parseInt(lgState.filterAsn);
        if (!isNaN(fa)) {
          var found = false;
          for (var i=0;i<filtered.length;i++) {
            var t = lgTruncatePath(lgCleanPath(filtered[i].as_path));
            if (t.indexOf(fa) !== -1) { found = true; break; }
          }
          if (!found) {
            for (var i=0;i<filtered.length;i++) {
              if (lgCleanPath(filtered[i].as_path).indexOf(fa) !== -1) return true;
            }
          }
        }
      }
      return false;
    }

    function lgBuildGraph(paths) {
      var nodeIds = {};
      var edgeKeys = {};
      var edges = [];
      var originAsns = lgState.originAsns;

      for (var p=0;p<paths.length;p++) {
        var reversed = paths[p].slice().reverse();
        for (var n=0;n<reversed.length;n++) {
          nodeIds[reversed[n]] = true;
          if (n > 0) {
            var ek = reversed[n-1] + '->' + reversed[n];
            if (!edgeKeys[ek]) { edgeKeys[ek] = true; edges.push({from: reversed[n-1], to: reversed[n]}); }
          }
        }
      }

      var nodes = Object.keys(nodeIds).map(Number);
      if (nodes.length === 0) return { nodes: [], edges: [], positions: {} };

      // Use dagre for layout
      var g = new dagre.graphlib.Graph();
      g.setDefaultEdgeLabel(function() { return {}; });
      g.setGraph({ rankdir: 'LR', nodesep: 40, ranksep: 120, marginx: 30, marginy: 30 });

      var nw = 150, nh = 46;
      nodes.forEach(function(asn) { g.setNode(String(asn), { width: nw, height: nh }); });
      edges.forEach(function(e) { g.setEdge(String(e.from), String(e.to)); });
      dagre.layout(g);

      var positions = {};
      nodes.forEach(function(asn) {
        var nd = g.node(String(asn));
        positions[asn] = { x: nd.x - nw/2, y: nd.y - nh/2 };
      });

      return { nodes: nodes, edges: edges, positions: positions, nodeWidth: nw, nodeHeight: nh };
    }

    function lgRenderSvg(graph) {
      var nodes = graph.nodes, edges = graph.edges, positions = graph.positions;
      var nw = graph.nodeWidth || 150, nh = graph.nodeHeight || 46;
      if (nodes.length === 0) return '<div class="text-center py-8 text-cf-gray text-xs">No routes to display with current filters</div>';

      // Compute bounds
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      nodes.forEach(function(asn) {
        var p = positions[asn];
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x + nw > maxX) maxX = p.x + nw;
        if (p.y + nh > maxY) maxY = p.y + nh;
      });
      var pad = 40;
      var vbX = minX - pad, vbY = minY - pad, vbW = (maxX - minX) + 2*pad, vbH = (maxY - minY) + 2*pad;
      lgState.baseViewBox = { x: vbX, y: vbY, w: vbW, h: vbH };
      lgState.viewBox = { x: vbX, y: vbY, w: vbW, h: vbH };

      var isLight = document.documentElement.getAttribute('data-theme') === 'light';
      var edgeColor = '#8A2BE2';
      var textColor = isLight ? '#111827' : '#E5E7EB';
      var subTextColor = isLight ? '#6B7280' : '#8B949E';
      var defaultFill = isLight ? '#FFFFFF' : '#1F2937';
      var defaultStroke = isLight ? '#D1D5DB' : '#374151';

      var svg = '<svg id="lg-svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + vbX + ' ' + vbY + ' ' + vbW + ' ' + vbH + '" class="lg-graph-svg" style="height:500px;">';
      svg += '<defs><marker id="lg-arrow" viewBox="0 0 10 8" refX="10" refY="4" markerWidth="8" markerHeight="6" orient="auto"><path d="M0,0 L10,4 L0,8" fill="' + edgeColor + '" opacity="0.7"/></marker></defs>';

      // Edges
      edges.forEach(function(e) {
        var fp = positions[e.from], tp = positions[e.to];
        if (!fp || !tp) return;
        var x1 = fp.x + nw, y1 = fp.y + nh/2, x2 = tp.x, y2 = tp.y + nh/2;
        var cpx = (x1 + x2) / 2;
        svg += '<path class="lg-edge" d="M' + x1 + ',' + y1 + ' C' + cpx + ',' + y1 + ' ' + cpx + ',' + y2 + ' ' + x2 + ',' + y2 + '" stroke="' + edgeColor + '" marker-end="url(#lg-arrow)"/>';
      });

      // Nodes
      nodes.forEach(function(asn) {
        var p = positions[asn];
        if (!p) return;
        var info = lgState.asnInfoMap[asn] || {};
        var isOrigin = lgState.originAsns.has(asn);
        var rpki = isOrigin ? (lgState.rpkiMap[asn] || null) : null;
        var isTainted = lgState.taintedAsns.has(asn) && rpki !== 'invalid';
        var isFiltered = lgState.filterAsn && String(asn) === lgState.filterAsn;

        var fill = defaultFill, stroke = defaultStroke, strokeW = 1.5;
        if (rpki === 'valid') { stroke = '#4ade80'; fill = isLight ? '#F0FDF4' : '#052E16'; }
        else if (rpki === 'invalid') { stroke = '#f87171'; fill = isLight ? '#FEF2F2' : '#450A0A'; strokeW = 2; }
        else if (isTainted) { stroke = '#fbbf24'; fill = isLight ? '#FFFBEB' : '#422006'; }
        if (isFiltered) { strokeW = 2.5; stroke = '#6366f1'; }

        var flag = lgCountryFlag(info.country_code || '');
        var name = lgGetName(asn);
        var rpkiIcon = '';
        if (rpki === 'valid') rpkiIcon = ' <tspan fill="#16a34a" font-size="11">\\u2713</tspan>';
        else if (rpki === 'invalid') rpkiIcon = ' <tspan fill="#dc2626" font-size="11">\\u2717</tspan>';

        svg += '<g class="lg-node" onclick="lgToggleAsnFilter(' + asn + ')" transform="translate(' + p.x + ',' + p.y + ')">';
        svg += '<rect width="' + nw + '" height="' + nh + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + strokeW + '" rx="6"/>';
        svg += '<text x="' + (nw/2) + '" y="18" text-anchor="middle" fill="' + textColor + '" font-size="13" font-weight="600" font-family="Inter,system-ui,sans-serif">AS ' + asn + rpkiIcon + '</text>';
        if (flag || name) {
          svg += '<text x="' + (nw/2) + '" y="34" text-anchor="middle" fill="' + subTextColor + '" font-size="10" font-family="Inter,system-ui,sans-serif">' + flag + (flag && name ? ' ' : '') + escHtml(name) + '</text>';
        }
        svg += '</g>';
      });

      svg += '</svg>';
      return svg;
    }

    function lgRenderFilters() {
      var routes = lgState.result ? lgState.result.routes : [];
      var meta = lgState.result ? lgState.result.meta : {};
      var collectors = meta.collectors || [];

      // Count RPKI
      var preRpki = routes.filter(function(r) {
        if (!r.as_path || r.as_path.length === 0) return false;
        if (lgState.filterCollector && r.collector !== lgState.filterCollector) return false;
        if (lgState.filterAsn) { var fa = parseInt(lgState.filterAsn); if (!isNaN(fa) && r.as_path.indexOf(fa) === -1) return false; }
        return true;
      });
      var validCount = 0, invalidCount = 0;
      preRpki.forEach(function(r) {
        var origin = r.as_path[r.as_path.length - 1];
        var rpki = lgState.rpkiMap[origin];
        if (rpki === 'valid') validCount++;
        else if (rpki === 'invalid') invalidCount++;
      });

      var collectorsHtml = '<select onchange="lgState.filterCollector=this.value;lgRefresh()" style="min-width:130px">';
      collectorsHtml += '<option value="">All collectors (' + collectors.length + ')</option>';
      collectors.forEach(function(c) {
        var sel = lgState.filterCollector === c.collector ? ' selected' : '';
        collectorsHtml += '<option value="' + escAttr(c.collector) + '"' + sel + '>' + escHtml(c.collector) + ' (' + c.peers_count + ' peers)</option>';
      });
      collectorsHtml += '</select>';

      var html = '<div class="lg-filter-bar">';
      html += collectorsHtml;
      html += '<label style="gap:2px"><span style="font-weight:500">ASN filter</span> <input type="text" value="' + escAttr(lgState.filterAsn) + '" placeholder="Filter..." oninput="lgState.filterAsn=this.value;lgRefresh()" style="width:90px"></label>';
      if (lgState.filterAsn) html += '<button onclick="lgState.filterAsn=\\'\\';lgRefresh()" style="font-size:12px;color:var(--muted);cursor:pointer;background:none;border:none">&times;</button>';
      html += '<label><input type="checkbox" ' + (lgState.showRpkiValid ? 'checked' : '') + ' onchange="lgState.showRpkiValid=this.checked;lgRefresh()"> RPKI valid (' + validCount + ')</label>';
      html += '<label><input type="checkbox" ' + (lgState.showRpkiInvalid ? 'checked' : '') + ' onchange="lgState.showRpkiInvalid=this.checked;lgRefresh()"> RPKI invalid (' + invalidCount + ')</label>';
      // Refresh controls (right-justified)
      var isRunning = !!lgState.refreshInterval;
      html += '<div class="lg-refresh-bar" style="margin-left:auto">';
      if (isRunning) {
        html += '<span class="lg-refresh-dot active"></span>';
        html += '<span id="lg-refresh-countdown">' + lgState.refreshCountdown + 's</span>';
        html += '<button onclick="lgStopRefresh()" style="font-size:10px;padding:2px 8px;border-radius:4px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-primary);cursor:pointer">Stop</button>';
      } else {
        html += '<button onclick="lgStartRefresh()" style="font-size:10px;padding:2px 8px;border-radius:4px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-primary);cursor:pointer">Auto (30s)</button>';
      }
      html += '<button onclick="lgManualRefresh()" style="font-size:10px;padding:2px 8px;border-radius:4px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-primary);cursor:pointer" title="Refresh now">&#x21bb;</button>';
      html += '</div>';
      html += '</div>';
      return html;
    }

    function lgRenderPathToggle(filtered, forceFullMsg) {
      var disableTier1 = !!forceFullMsg;
      var html = '<div style="display:flex;align-items:center;gap:8px;margin:8px 0">';
      html += '<div class="lg-path-toggle">';
      html += '<button onclick="lgState.showTier1=true;lgRefresh()" class="' + (lgState.showTier1 && !disableTier1 ? 'active' : '') + '"' + (disableTier1 ? ' disabled' : '') + '>Tier-1 paths</button>';
      html += '<button onclick="lgState.showTier1=false;lgRefresh()" class="' + (!lgState.showTier1 || disableTier1 ? 'active' : '') + '">Full paths</button>';
      html += '</div>';
      html += '<span class="lg-info-icon">i<span class="lg-info-tip">Tier-1 ASes: ' + TIER1_IPV4.join(', ') + (lgState.isIPv6 ? ', 6939 (IPv6)' : '') + '</span></span>';
      if (forceFullMsg) html += '<span style="font-size:11px;color:var(--muted);font-style:italic">' + escHtml(forceFullMsg) + '</span>';
      html += '</div>';
      return html;
    }

    function lgRenderVisibility() {
      var meta = lgState.result ? lgState.result.meta : {};
      var prefixOrigins = meta.prefix_origins || [];
      var collectors = meta.collectors || [];
      var routes = lgState.result ? lgState.result.routes : [];
      if (prefixOrigins.length === 0) return '';

      // Overall visibility (from first prefix_origin)
      var po = prefixOrigins[0];
      var visPct = Math.round(po.visibility * 100 * 10) / 10;
      var visBadgeClass = visPct >= 95 ? 'lg-vis-badge-green' : visPct >= 50 ? 'lg-vis-badge-yellow' : 'lg-vis-badge-red';

      // Info icon tooltip text
      var infoTip = 'Prefix Visibility shows the percentage of global BGP route collectors that can see your prefix. '
        + 'Data is sourced from RouteViews and RIPE RIS collectors via Cloudflare Radar, with an independent cross-reference from RIPEstat.\\n\\n'
        + '100% visibility \\u2014 Your prefix is fully propagated and visible to all monitored peers.\\n\\n'
        + '< 100% visibility \\u2014 Some peers cannot see your prefix. This could indicate:\\n'
        + '\\u2022 Recent announcement still propagating (allow 5\\u201315 minutes)\\n'
        + '\\u2022 BGP convergence in progress\\n'
        + '\\u2022 Routing filtering by upstream providers\\n'
        + '\\u2022 Missing or incorrect IRR/RPKI records causing route rejection\\n'
        + '\\u2022 Potential routing issues or route leaks\\n\\n'
        + 'If visibility remains below 95% for an extended period, investigate your upstream BGP sessions and route authorization records.';

      var html = '<div class="lg-vis-section">';
      html += '<div class="lg-vis-header">';
      html += '<span style="font-weight:600;font-size:13px;color:var(--text-strong)">Prefix Visibility</span>';
      html += '<span class="lg-info-icon">i<span class="lg-info-tip" style="width:360px;white-space:pre-line">' + escHtml(infoTip) + '</span></span>';
      html += '<span class="lg-vis-badge ' + visBadgeClass + '">' + visPct + '% visible</span>';
      html += '<span style="font-size:12px;color:var(--muted)">' + po.total_visible + ' / ' + po.total_peers + ' peers see ' + escHtml(lgState.prefix) + '</span>';
      html += '<button onclick="lgState.showVisibility=!lgState.showVisibility;lgRefresh()" style="margin-left:auto;font-size:11px;padding:3px 10px;border-radius:4px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-primary);cursor:pointer">' + (lgState.showVisibility ? 'Hide' : 'Show') + ' visibility</button>';
      html += '</div>';

      // Side-by-side comparison with RIPEstat
      var ripestat = lgState.ripestatVisibility;
      if (ripestat && ripestat.total_peers > 0 && ripestat.total_seeing > 0) {
        var ripeVisPct = Math.round(ripestat.visibility * 100 * 10) / 10;
        var ripeBadgeClass = ripeVisPct >= 95 ? 'lg-vis-badge-green' : ripeVisPct >= 50 ? 'lg-vis-badge-yellow' : 'lg-vis-badge-red';
        var discrepancy = Math.abs(visPct - ripeVisPct);

        html += '<div style="display:flex;align-items:center;gap:12px;margin:6px 0 4px;flex-wrap:wrap">';
        html += '<div style="display:flex;align-items:center;gap:6px;font-size:11px">';
        html += '<span style="color:var(--muted)">Cloudflare Radar:</span>';
        html += '<span class="lg-vis-badge ' + visBadgeClass + '" style="font-size:10px">' + visPct + '%</span>';
        html += '<span style="color:var(--muted)">(' + po.total_visible + '/' + po.total_peers + ' peers)</span>';
        html += '</div>';
        html += '<div style="display:flex;align-items:center;gap:6px;font-size:11px">';
        html += '<span style="color:var(--muted)">RIPE RIS:</span>';
        html += '<span class="lg-vis-badge ' + ripeBadgeClass + '" style="font-size:10px">' + ripeVisPct + '%</span>';
        html += '<span style="color:var(--muted)">(' + ripestat.total_seeing + '/' + ripestat.total_peers + ' peers)</span>';
        html += '</div>';
        if (discrepancy > 10) {
          html += '<span class="lg-vis-badge lg-vis-badge-yellow" style="font-size:10px">&#9888; ' + Math.round(discrepancy) + '% discrepancy</span>';
        }
        html += '</div>';
        if (ripestat.query_time) {
          html += '<div style="font-size:10px;color:var(--muted);margin-bottom:4px">RIPE RIS data as of ' + escHtml(ripestat.query_time) + ' (snapshots at 00:00, 08:00, 16:00 UTC)</div>';
        }
      } else if (ripestat && ripestat.total_peers > 0 && ripestat.total_seeing === 0) {
        html += '<div style="font-size:11px;color:var(--muted);margin:6px 0 4px">RIPE RIS: Prefix not found in RIPE RIS collectors at this exact CIDR. Visibility data available only via Cloudflare Radar (RouteViews + RIS).</div>';
      }

      if (lgState.showVisibility) {
        // Compute per-collector visibility with peer details
        var collectorPeerAsns = {};
        routes.forEach(function(r) {
          if (!collectorPeerAsns[r.collector]) collectorPeerAsns[r.collector] = {};
          var key = r.peer_asn || r.peer_ip;
          if (key) collectorPeerAsns[r.collector][key] = r.peer_asn;
        });

        collectors.forEach(function(c) {
          var peerMap = collectorPeerAsns[c.collector] || {};
          var peerAsnList = Object.values(peerMap).filter(Boolean);
          var uniquePeerAsns = [];
          var seenAsn = {};
          peerAsnList.forEach(function(a) { if (!seenAsn[a]) { seenAsn[a] = true; uniquePeerAsns.push(a); } });
          uniquePeerAsns.sort(function(a, b) { return a - b; });
          var seen = Object.keys(peerMap).length;
          var total = c.peers_count || 1;
          var pct = Math.round(seen / total * 100);
          var barClass = pct >= 100 ? 'lg-vis-bar-green' : pct > 0 ? 'lg-vis-bar-yellow' : 'lg-vis-bar-gray';
          var isPartial = pct > 0 && pct < 100;
          var missing = total - seen;
          var isIPv6Only = c.peers_v4_count === 0 && c.peers_v6_count > 0;
          var isExpanded = !!lgState.expandedCollectors[c.collector];

          html += '<div class="lg-vis-row' + (isPartial ? ' lg-vis-partial' : '') + '" onclick="lgToggleCollector(\\'' + escAttr(c.collector) + '\\')">';
          html += '<span class="lg-vis-chevron' + (isExpanded ? ' open' : '') + '">&#9654;</span>';
          html += '<span class="lg-vis-name">' + escHtml(c.collector) + '</span>';
          html += '<div class="lg-vis-bar-wrap"><div class="lg-vis-bar ' + barClass + '" style="width:' + Math.min(pct, 100) + '%"></div></div>';
          html += '<span class="lg-vis-pct">' + pct + '%</span>';
          if (isIPv6Only) html += '<span class="lg-vis-badge lg-vis-badge-green" style="font-size:10px">IPv6 only</span>';
          if (missing > 0 && pct < 100) html += '<span class="lg-vis-badge lg-vis-badge-red" style="font-size:10px">' + missing + ' missing</span>';
          html += '<span class="lg-vis-peers">' + seen + ' / ' + total + ' peers</span>';
          html += '</div>';

          if (isExpanded && uniquePeerAsns.length > 0) {
            html += '<div class="lg-vis-detail">';
            html += '<div class="lg-vis-detail-label">Visible peers (' + uniquePeerAsns.length + ')</div>';
            html += '<div class="lg-vis-peer-grid">';
            uniquePeerAsns.forEach(function(asn) {
              var info = lgState.asnInfoMap[asn] || {};
              var flag = lgCountryFlag(info.country_code || '');
              var name = info.org_name || info.as_name || '';
              if (name.length > 20) name = name.substring(0, 18) + '\\u2026';
              var chipClass = 'lg-asn-chip lg-chip-tip';
              if (lgState.filterAsn && String(asn) === lgState.filterAsn) chipClass += ' lg-asn-chip-filtered';
              html += '<span class="' + chipClass + '" onclick="event.stopPropagation();lgToggleAsnFilter(' + asn + ')">';
              html += (flag ? flag + ' ' : '') + 'AS' + asn;
              html += '<span class="lg-chip-tiptext">' + (flag ? flag + ' ' : '') + escHtml(name || 'AS' + asn) + '</span>';
              html += '</span>';
            });
            html += '</div>';
            html += '</div>';
          }
        });
      }

      html += '</div>';
      return html;
    }

    function lgRenderTable(filtered) {
      if (filtered.length === 0) return '<div class="text-center py-4 text-cf-gray text-xs">No routes match the current filters</div>';

      var html = '<div class="overflow-x-auto mt-4 border-t border-cf-border pt-4">';
      html += '<div class="flex items-center justify-between mb-2 flex-wrap gap-2">';
      html += '<div class="flex items-center gap-2">';
      html += '<h3 style="font-size:13px;font-weight:600;color:var(--text-strong)">Routes to <span class="font-mono" style="color:#6366f1">' + escHtml(lgState.prefix) + '</span></h3>';
      html += '<span style="font-size:11px;color:var(--muted)">' + filtered.length + ' routes</span>';
      html += '</div>';
      html += '<button onclick="lgState.showRoutes=!lgState.showRoutes;lgRefresh()" style="font-size:11px;padding:3px 10px;border-radius:4px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-primary);cursor:pointer">' + (lgState.showRoutes ? 'Hide' : 'Show') + ' routes</button>';
      html += '</div>';

      if (!lgState.showRoutes) {
        html += '</div>';
        return html;
      }

      html += '<table class="w-full text-xs"><thead><tr class="border-b border-cf-border">';
      html += '<th class="px-1 py-2 text-cf-gray font-medium w-8">JSON</th>';
      html += '<th class="px-2 py-2 text-cf-gray font-medium text-left">Last updated</th>';
      html += '<th class="px-2 py-2 text-cf-gray font-medium text-left">Collector</th>';
      html += '<th class="px-2 py-2 text-cf-gray font-medium text-left">AS Path</th>';
      html += '<th class="px-2 py-2 text-cf-gray font-medium text-left">Communities</th>';
      html += '</tr></thead><tbody>';

      for (var i = 0; i < filtered.length; i++) {
        var route = filtered[i];
        var origin = route.as_path[route.as_path.length - 1];
        var rpki = lgState.rpkiMap[origin];
        var rowClass = rpki === 'invalid' ? ' lg-table-row-invalid' : '';

        html += '<tr class="border-b border-cf-border hover:bg-cf-surface' + rowClass + '">';

        // JSON button
        html += '<td class="px-1 py-1.5 text-center"><button onclick="lgShowJson(' + i + ')" class="text-cf-gray hover:text-cf-orange" title="View JSON"><svg class="w-3.5 h-3.5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg></button></td>';

        // Timestamp
        html += '<td class="px-2 py-1.5 text-cf-gray whitespace-nowrap"><span class="lg-chip-tip">' + lgRelativeTime(route.timestamp) + '<span class="lg-chip-tiptext">' + escHtml(route.timestamp || '') + '</span></span></td>';

        // Collector
        html += '<td class="px-2 py-1.5 text-cf-gray whitespace-nowrap"><span class="lg-chip-tip">' + escHtml(route.collector || '') + '<span class="lg-chip-tiptext">Peer: ' + escHtml(route.peer_ip || '') + '</span></span></td>';

        // AS Path chips
        html += '<td class="px-2 py-1.5"><div style="display:flex;flex-wrap:nowrap;gap:3px;align-items:center">';
        for (var j = 0; j < route.as_path.length; j++) {
          var asn = route.as_path[j];
          var isOrig = j === route.as_path.length - 1;
          var chipRpki = isOrig ? (lgState.rpkiMap[asn] || null) : null;
          var chipClass = 'lg-asn-chip lg-chip-tip';
          if (chipRpki === 'invalid') chipClass += ' lg-asn-chip-invalid';
          if (lgState.filterAsn && String(asn) === lgState.filterAsn) chipClass += ' lg-asn-chip-filtered';
          var info = lgState.asnInfoMap[asn] || {};
          var tipText = lgCountryFlag(info.country_code || '') + ' ' + (info.org_name || info.as_name || 'AS' + asn);
          if (isOrig && chipRpki) tipText += ' \\u00b7 RPKI: ' + chipRpki;
          var rpkiIcon = '';
          if (chipRpki === 'valid') rpkiIcon = '<span style="color:#16a34a;margin-left:2px">\\u2713</span>';
          else if (chipRpki === 'invalid') rpkiIcon = '<span style="color:#dc2626;margin-left:2px">\\u2717</span>';

          html += '<span class="' + chipClass + '" onclick="lgToggleAsnFilter(' + asn + ')">' + asn + rpkiIcon + '<span class="lg-chip-tiptext">' + escHtml(tipText) + '</span></span>';
        }
        html += '</div></td>';

        // Communities
        html += '<td class="px-2 py-1.5"><div style="display:flex;flex-wrap:wrap;gap:2px">';
        var communities = route.communities || [];
        if (typeof communities === 'string') communities = communities.split(' ').filter(Boolean);
        for (var k = 0; k < communities.length; k++) {
          html += '<span class="lg-community-tag">' + escHtml(communities[k]) + '</span>';
        }
        html += '</div></td>';

        html += '</tr>';
      }

      html += '</tbody></table></div>';
      return html;
    }

    function lgRenderFilterBanner(filtered, total) {
      if (filtered.length >= total || total === 0) return '';
      var parts = [];
      if (lgState.filterAsn) parts.push('ASN ' + escHtml(lgState.filterAsn));
      if (lgState.filterCollector) parts.push('collector: ' + escHtml(lgState.filterCollector));
      if (!lgState.showRpkiValid) parts.push('hiding RPKI valid');
      if (!lgState.showRpkiInvalid) parts.push('hiding RPKI invalid');
      var html = '<div class="lg-filter-banner">';
      html += '<span>Filters active \\u2014 showing <strong>' + filtered.length + '</strong> of <strong>' + total + '</strong> routes' + (parts.length ? ' (' + parts.join(', ') + ')' : '') + '</span>';
      html += '<button onclick="lgState.filterAsn=\\'\\';lgState.filterCollector=\\'\\';lgState.showRpkiValid=true;lgState.showRpkiInvalid=true;lgRefresh()" style="font-size:11px;padding:3px 10px;border-radius:4px;border:1px solid;cursor:pointer;background:none;color:inherit">Clear all</button>';
      html += '</div>';
      return html;
    }

    function lgStartRefresh() {
      lgStopRefresh();
      lgState.refreshCountdown = lgState.refreshSeconds;
      lgState.refreshInterval = setInterval(function() {
        lgState.refreshCountdown--;
        // Update just the countdown display without full re-render
        var countEl = document.getElementById('lg-refresh-countdown');
        if (countEl) countEl.textContent = lgState.refreshCountdown + 's';
        if (lgState.refreshCountdown <= 0) {
          lgManualRefresh();
        }
      }, 1000);
      lgRefresh();
    }

    function lgStopRefresh() {
      if (lgState.refreshInterval) {
        clearInterval(lgState.refreshInterval);
        lgState.refreshInterval = null;
      }
      lgState.refreshCountdown = 0;
    }

    async function lgManualRefresh() {
      if (!lgState.prefix) return;
      // Reset countdown
      lgState.refreshCountdown = lgState.refreshSeconds;
      try {
        // Fetch Radar routes and RIPEstat visibility in parallel
        var lgPromise = fetch('/api/looking-glass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefix: lgState.prefix, account_id: lgState.accountId })
        });
        var ripestatPromise = fetch('/api/ripestat-visibility?prefix=' + encodeURIComponent(lgState.prefix))
          .then(function(r) { return r.json(); })
          .then(function(d) { if (d.result) lgState.ripestatVisibility = d.result; })
          .catch(function() { /* RIPEstat is optional */ });

        var resp = await lgPromise;
        var data = await resp.json();
        if (data.error || !data.result || !data.result.routes) return;
        lgState.result = data.result;

        // Rebuild lookup maps
        lgState.asnInfoMap = {};
        lgState.rpkiMap = {};
        lgState.originAsns = new Set();
        lgState.taintedAsns = new Set();
        var meta = data.result.meta || {};
        if (meta.asn_info) {
          meta.asn_info.forEach(function(info) { lgState.asnInfoMap[info.asn] = info; });
        }
        if (meta.prefix_origins) {
          meta.prefix_origins.forEach(function(po) { lgState.rpkiMap[po.origin] = po.rpki_validation; });
        }
        data.result.routes.forEach(function(r) {
          if (r.as_path && r.as_path.length > 0) {
            var origin = r.as_path[r.as_path.length - 1];
            lgState.originAsns.add(origin);
            if (lgState.rpkiMap[origin] === 'invalid') {
              r.as_path.forEach(function(asn) { lgState.taintedAsns.add(asn); });
            }
          }
        });
        await ripestatPromise;
        lgRefresh();
      } catch (e) {
        // Silently ignore refresh errors
      }
    }

    function lgRefresh() {
      if (!lgState.result) return;
      var container = document.getElementById('lg-content');
      var allRoutes = lgState.result.routes || [];
      var filtered = lgGetFilteredRoutes();

      // Check if we need to force full paths
      var forceFullMsg = '';
      if (lgState.showTier1) {
        if (lgShouldForceFullPaths(filtered)) {
          lgState.showTier1 = false;
          if (!lgPathReachesTier1(lgCleanPath((filtered[0] || {}).as_path || []))) {
            forceFullMsg = 'No paths reach Tier-1 \\u2014 showing full paths';
          } else {
            forceFullMsg = 'Filtered ASN not in Tier-1 paths \\u2014 showing full paths';
          }
        }
      }

      var processedPaths = lgGetProcessedPaths(filtered);
      var graph = lgBuildGraph(processedPaths);

      var html = '';
      html += lgRenderFilters();
      html += lgRenderPathToggle(filtered, forceFullMsg);

      // Graph
      html += '<div class="lg-graph-wrap" id="lg-graph-wrap">';
      html += lgRenderSvg(graph);
      html += '<div class="lg-zoom-controls">';
      html += '<button class="lg-zoom-btn" onclick="lgZoom(0.8)" title="Zoom in">+</button>';
      html += '<button class="lg-zoom-btn" onclick="lgZoom(1.25)" title="Zoom out">&minus;</button>';
      html += '<button class="lg-zoom-btn" onclick="lgFitView()" title="Fit view" style="font-size:12px">&#x2922;</button>';
      html += '</div>';
      html += '</div>';

      // Filter banner
      html += lgRenderFilterBanner(filtered, allRoutes.length);

      // Visibility
      html += lgRenderVisibility();

      // Table
      html += lgRenderTable(filtered);

      container.innerHTML = html;

      // Attach pan/zoom events
      lgAttachSvgEvents();
    }

    // Register document-level pan handlers only once
    var lgDocEventsAttached = false;
    function lgAttachDocEvents() {
      if (lgDocEventsAttached) return;
      lgDocEventsAttached = true;
      document.addEventListener('mousemove', function(e) {
        if (!lgState.isPanning) return;
        var svgEl = document.getElementById('lg-svg');
        if (!svgEl) return;
        var rect = svgEl.getBoundingClientRect();
        var scaleX = lgState.viewBox.w / rect.width;
        var scaleY = lgState.viewBox.h / rect.height;
        var dx = (e.clientX - lgState.panStart.x) * scaleX;
        var dy = (e.clientY - lgState.panStart.y) * scaleY;
        lgState.viewBox.x = lgState.panVBStart.x - dx;
        lgState.viewBox.y = lgState.panVBStart.y - dy;
        lgUpdateViewBox();
      });
      document.addEventListener('mouseup', function() {
        if (lgState.isPanning) {
          lgState.isPanning = false;
          var svgEl = document.getElementById('lg-svg');
          if (svgEl) svgEl.classList.remove('panning');
        }
      });
    }

    function lgAttachSvgEvents() {
      var svg = document.getElementById('lg-svg');
      if (!svg) return;
      lgAttachDocEvents();

      svg.addEventListener('mousedown', function(e) {
        if (e.target.closest('.lg-node')) return;
        lgState.isPanning = true;
        lgState.panStart = { x: e.clientX, y: e.clientY };
        lgState.panVBStart = { x: lgState.viewBox.x, y: lgState.viewBox.y };
        svg.classList.add('panning');
        e.preventDefault();
      });
      svg.addEventListener('wheel', function(e) {
        e.preventDefault();
        var factor = e.deltaY > 0 ? 1.1 : 0.9;
        lgZoomAt(factor, e.clientX, e.clientY);
      }, { passive: false });
    }

    function lgUpdateViewBox() {
      var svg = document.getElementById('lg-svg');
      if (!svg) return;
      var vb = lgState.viewBox;
      svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h);
    }

    function lgZoom(factor) {
      var svg = document.getElementById('lg-svg');
      if (!svg) return;
      var rect = svg.getBoundingClientRect();
      lgZoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
    }

    function lgZoomAt(factor, clientX, clientY) {
      var svg = document.getElementById('lg-svg');
      if (!svg) return;
      var rect = svg.getBoundingClientRect();
      var vb = lgState.viewBox;
      var mx = vb.x + (clientX - rect.left) / rect.width * vb.w;
      var my = vb.y + (clientY - rect.top) / rect.height * vb.h;
      var newW = vb.w * factor;
      var newH = vb.h * factor;
      lgState.viewBox = {
        x: mx - (mx - vb.x) * factor,
        y: my - (my - vb.y) * factor,
        w: newW,
        h: newH
      };
      lgUpdateViewBox();
    }

    function lgFitView() {
      lgState.viewBox = { x: lgState.baseViewBox.x, y: lgState.baseViewBox.y, w: lgState.baseViewBox.w, h: lgState.baseViewBox.h };
      lgUpdateViewBox();
    }

    function lgToggleCollector(collector) {
      lgState.expandedCollectors[collector] = !lgState.expandedCollectors[collector];
      lgRefresh();
    }

    function lgToggleAsnFilter(asn) {
      lgState.filterAsn = lgState.filterAsn === String(asn) ? '' : String(asn);
      lgRefresh();
    }

    function lgShowJson(idx) {
      var filtered = lgGetFilteredRoutes();
      var route = filtered[idx];
      if (!route) return;
      var json = JSON.stringify({
        timestamp: route.timestamp,
        prefix: route.prefix,
        as_path: route.as_path,
        collector: route.collector,
        peer_ip: route.peer_ip,
        peer_asn: route.peer_asn,
        next_hop: route.next_hop,
        communities: route.communities
      }, null, 2);
      document.getElementById('lg-json-content').textContent = json;
      document.getElementById('lg-json-modal').classList.remove('hidden');
      document.getElementById('lg-json-copy-btn').textContent = 'Copy';
    }

    function closeLgJsonModal() {
      document.getElementById('lg-json-modal').classList.add('hidden');
    }

    function copyLgJson() {
      var text = document.getElementById('lg-json-content').textContent;
      navigator.clipboard.writeText(text).then(function() {
        document.getElementById('lg-json-copy-btn').textContent = 'Copied!';
        setTimeout(function() { document.getElementById('lg-json-copy-btn').textContent = 'Copy'; }, 1500);
      });
    }

    async function openLgModal(prefix, accountId) {
      document.getElementById('lg-prefix-label').textContent = prefix;
      document.getElementById('lg-content').innerHTML =
        '<div class="flex items-center justify-center py-12"><div class="spinner"></div><span class="ml-2 text-xs text-cf-gray">Loading BGP routes for ' + escHtml(prefix) + '...</span></div>';
      document.getElementById('lg-modal').classList.remove('hidden');

      // Reset state
      lgState.result = null;
      lgState.prefix = prefix;
      lgState.accountId = accountId;
      lgState.isIPv6 = prefix.indexOf(':') !== -1;
      lgState.asnInfoMap = {};
      lgState.rpkiMap = {};
      lgState.originAsns = new Set();
      lgState.taintedAsns = new Set();
      lgState.showTier1 = true;
      lgState.filterAsn = '';
      lgState.showRpkiValid = true;
      lgState.showRpkiInvalid = true;
      lgState.filterCollector = '';
      lgState.showVisibility = false;
      lgState.showRoutes = false;
      lgState.expandedCollectors = {};
      lgState.ripestatVisibility = null;
      lgStopRefresh();
      lhReset(prefix, accountId);
      lgSwitchTab('paths');

      try {
        // Fetch Radar routes and RIPEstat visibility in parallel
        var lgPromise = fetch('/api/looking-glass', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefix: prefix, account_id: accountId })
        });
        var ripestatPromise = fetch('/api/ripestat-visibility?prefix=' + encodeURIComponent(prefix))
          .then(function(r) { return r.json(); })
          .then(function(d) { if (d.result) lgState.ripestatVisibility = d.result; })
          .catch(function() { /* RIPEstat is optional - ignore errors */ });

        var resp = await lgPromise;
        var data = await resp.json();
        if (data.error) {
          document.getElementById('lg-content').innerHTML =
            '<div class="text-center py-8 text-red-400 text-xs">' + escHtml(data.error) + '</div>';
          return;
        }
        var result = data.result;
        if (!result || !result.routes || result.routes.length === 0) {
          document.getElementById('lg-content').innerHTML =
            '<div class="text-center py-8 text-cf-gray text-xs">No BGP routes found for ' + escHtml(prefix) + '</div>';
          return;
        }

        lgState.result = result;

        // Build lookup maps
        var meta = result.meta || {};
        if (meta.asn_info) {
          for (var i = 0; i < meta.asn_info.length; i++) {
            var info = meta.asn_info[i];
            lgState.asnInfoMap[info.asn] = info;
          }
        }
        if (meta.prefix_origins) {
          for (var i = 0; i < meta.prefix_origins.length; i++) {
            var po = meta.prefix_origins[i];
            lgState.rpkiMap[po.origin] = po.rpki_validation;
          }
        }

        // Determine origin ASNs and tainted ASNs
        result.routes.forEach(function(r) {
          if (r.as_path && r.as_path.length > 0) {
            var origin = r.as_path[r.as_path.length - 1];
            lgState.originAsns.add(origin);
            if (lgState.rpkiMap[origin] === 'invalid') {
              r.as_path.forEach(function(asn) { lgState.taintedAsns.add(asn); });
            }
          }
        });

        // Auto-detect: if RPKI invalid exists, show invalid only + force full paths
        var hasInvalid = false;
        for (var key in lgState.rpkiMap) { if (lgState.rpkiMap[key] === 'invalid') { hasInvalid = true; break; } }
        if (hasInvalid) {
          lgState.showRpkiValid = false;
          lgState.showRpkiInvalid = true;
        }

        // Wait for RIPEstat to complete before rendering
        await ripestatPromise;
        lgRefresh();
      } catch (e) {
        document.getElementById('lg-content').innerHTML =
          '<div class="text-center py-8 text-red-400 text-xs">Failed to load: ' + escHtml(String(e)) + '</div>';
      }
    }

    function closeLgModal() {
      lgStopRefresh();
      document.getElementById('lg-modal').classList.add('hidden');
      lgState.result = null;
      lgState.ripestatVisibility = null;
      lhState.data = null;
      lhState.seq++;
    }

    // ─── Looking Glass: History tab ───────────────────────────────
    // Two sources: "replay" = RIPE RIS per-peer replay via RIPEstat BGPlay
    // (/api/bgp-history/replay), "samples" = Radar snapshots stored by the
    // poller (/api/bgp-history/samples). Both render the same SVG step chart.
    var LH_PRESETS = { '1h': 3600000, '6h': 21600000, '24h': 86400000, '7d': 604800000 };
    var LH_COLORS = { total: '#3b5ba9', totalFill: 'rgba(59,91,169,0.12)', via: '#c0743a', viaFill: 'rgba(192,116,58,0.35)',
      withdraw: '#b0415f', advertise: '#2f855a', alert: '#eab308', derived: '#8B949E' };
    // via: undefined = auto-pick a default transit, null = user chose "(none)".
    var lhState = { prefix: '', accountId: '', source: 'replay', preset: '24h', start: '', end: '', via: undefined,
      showDerived: true, data: null, error: '', loading: false, seq: 0, chart: null };

    function lhReset(prefix, accountId) {
      lhState.prefix = prefix;
      lhState.accountId = accountId;
      lhState.source = 'replay';
      lhState.preset = '24h';
      lhState.start = '';
      lhState.end = '';
      lhState.via = undefined;
      lhState.data = null;
      lhState.error = '';
      lhState.loading = false;
      lhState.chart = null;
      lhState.seq++;
    }

    function lgSwitchTab(tab) {
      var isHistory = tab === 'history';
      document.getElementById('lg-tab-paths').classList.toggle('active', !isHistory);
      document.getElementById('lg-tab-history').classList.toggle('active', isHistory);
      document.getElementById('lg-content').classList.toggle('hidden', isHistory);
      document.getElementById('lg-history').classList.toggle('hidden', !isHistory);
      if (isHistory) {
        lgStopRefresh();
        if (!lhState.data && !lhState.loading) lhLoad(); else lhRender();
      }
    }

    function lhWindow() {
      if (lhState.preset === 'custom' && lhState.start && lhState.end) {
        return { start: lhState.start + ':00Z', end: lhState.end + ':00Z' };
      }
      var end = Date.now();
      return { start: new Date(end - (LH_PRESETS[lhState.preset] || LH_PRESETS['24h'])).toISOString(), end: '' };
    }

    function lhSetSource(src) { lhState.source = src; lhState.via = undefined; lhLoad(); }
    function lhSetPreset(p) { lhState.preset = p; lhLoad(); }
    function lhSetVia(v) { lhState.via = v ? Number(v) : null; lhRender(); }
    function lhToggleDerived(on) { lhState.showDerived = on; lhRender(); }
    function lhApplyCustom() {
      var s = document.getElementById('lh-start').value;
      var e = document.getElementById('lh-end').value;
      if (!s || !e) return;
      lhState.preset = 'custom';
      lhState.start = s;
      lhState.end = e;
      lhLoad();
    }

    async function lhLoad() {
      var seq = ++lhState.seq;
      lhState.loading = true;
      lhState.error = '';
      lhState.data = null;
      lhRender();
      var w = lhWindow();
      var qs = 'prefix=' + encodeURIComponent(lhState.prefix) + '&start=' + encodeURIComponent(w.start) +
        (w.end ? '&end=' + encodeURIComponent(w.end) : '') +
        (lhState.accountId ? '&account_id=' + encodeURIComponent(lhState.accountId) : '');
      var url = (lhState.source === 'replay' ? '/api/bgp-history/replay?' : '/api/bgp-history/samples?') + qs;
      try {
        var resp = await fetch(url);
        var data = await resp.json();
        if (seq !== lhState.seq) return;
        if (data.error || !data.result) lhState.error = data.error || 'No data returned';
        else lhState.data = data.result;
      } catch (e) {
        if (seq !== lhState.seq) return;
        lhState.error = String(e);
      }
      lhState.loading = false;
      lhRender();
    }

    // Normalize either source into { t[], total[], via[]|null, totals label, transits[] }.
    function lhSeries() {
      var d = lhState.data;
      if (!d) return null;
      var startMs = new Date(d.start).getTime();
      var endMs = new Date(d.end).getTime();
      if (lhState.source === 'replay') {
        var transits = (d.top_transits || []).map(function(t) { return { asn: t.asn, name: t.name, peak: t.peak, start: t.start }; });
        if (lhState.via === undefined) lhState.via = d.default_via;
        var viaSeries = lhState.via != null ? d.via[String(lhState.via)] || null : null;
        return {
          startMs: startMs, endMs: endMs,
          t: d.timestamps.map(function(ts) { return new Date(ts).getTime(); }),
          total: d.visible, via: viaSeries, transits: transits,
          totalLabel: 'All visible paths (RIPE RIS)', unit: 'paths',
          markers: (d.markers || []).concat(d.derived_markers || []),
          peersTotal: d.peers_total, eventCount: d.event_count
        };
      }
      var samples = d.samples || [];
      var peaks = {};
      samples.forEach(function(s) {
        Object.keys(s.transit_counts || {}).forEach(function(asn) {
          peaks[asn] = Math.max(peaks[asn] || 0, s.transit_counts[asn]);
        });
      });
      var sTransits = Object.keys(peaks).map(function(asn) { return { asn: Number(asn), name: '', peak: peaks[asn], start: 0 }; })
        .sort(function(a, b) { return b.peak - a.peak; }).slice(0, 12);
      if (lhState.via === undefined && sTransits.length) {
        // Default to the busiest transit that is not on every path (where paths diverge).
        var divergent = samples.length ? samples[samples.length - 1].dominant_transit_asn : null;
        lhState.via = divergent != null ? divergent : sTransits[0].asn;
      }
      var t = samples.map(function(s) { return new Date(s.t).getTime(); });
      if (t.length) { t.push(endMs); }
      var total = samples.map(function(s) { return s.route_count; });
      if (total.length) total.push(total[total.length - 1]);
      var via = lhState.via != null ? samples.map(function(s) { return (s.transit_counts || {})[String(lhState.via)] || 0; }) : null;
      if (via && via.length) via.push(via[via.length - 1]);
      return {
        startMs: startMs, endMs: endMs, t: t, total: total, via: via, transits: sTransits,
        totalLabel: 'Radar routes seen (exact prefix)', unit: 'routes', markers: d.markers || [],
        samples: samples
      };
    }

    function lhFmtTime(ms, withDate) {
      var iso = new Date(ms).toISOString();
      return withDate ? iso.slice(5, 10) + ' ' + iso.slice(11, 16) : iso.slice(11, 16);
    }

    function lhStepPath(xs, ys, x, y) {
      var p = '';
      for (var i = 0; i < xs.length; i++) {
        var px = x(xs[i]).toFixed(1);
        var py = y(ys[i]).toFixed(1);
        if (i === 0) p += 'M' + px + ',' + py;
        else p += 'H' + px + 'V' + py;
      }
      return p;
    }

    function lhMarkerStyle(m) {
      if (m.source === 'derived') return { color: LH_COLORS.derived, dash: '2 3', width: 1, opacity: 0.8 };
      if (m.kind === 'withdraw') return { color: LH_COLORS.withdraw, dash: '5 4', width: 1.5, opacity: 1 };
      if (m.kind === 'advertise') return { color: LH_COLORS.advertise, dash: '', width: 1.5, opacity: 1 };
      return { color: LH_COLORS.alert, dash: '1 3', width: 2, opacity: 1 };
    }

    function lhRenderChart(s) {
      var W = 1000, H = 280, L = 48, R = 14, T = 14, B = 30;
      var span = Math.max(1, s.endMs - s.startMs);
      var yMax = 1;
      s.total.forEach(function(v) { if (v > yMax) yMax = v; });
      if (s.via) s.via.forEach(function(v) { if (v > yMax) yMax = v; });
      var step = Math.pow(10, Math.floor(Math.log10(yMax)));
      if (yMax / step > 5) step *= 2;
      if (yMax / step < 2) step /= 2;
      step = Math.max(1, Math.round(step));
      yMax = Math.ceil(yMax * 1.05 / step) * step;
      var x = function(ms) { return L + (Math.min(Math.max(ms, s.startMs), s.endMs) - s.startMs) / span * (W - L - R); };
      var y = function(v) { return T + (1 - v / yMax) * (H - T - B); };
      var base = y(0);
      var svg = '<svg class="lh-chart-svg" id="lh-svg" viewBox="0 0 ' + W + ' ' + H + '">';

      for (var v = 0; v <= yMax; v += step) {
        svg += '<line class="lh-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>';
        svg += '<text class="lh-axis" x="' + (L - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + v + '</text>';
      }
      var withDate = span > 86400000;
      var ticks = 8;
      for (var i = 0; i <= ticks; i++) {
        var tm = s.startMs + span * i / ticks;
        var tx = x(tm).toFixed(1);
        svg += '<line class="lh-grid" x1="' + tx + '" x2="' + tx + '" y1="' + T + '" y2="' + base.toFixed(1) + '" stroke-opacity="0.5"/>';
        svg += '<text class="lh-axis" x="' + tx + '" y="' + (H - 10) + '" text-anchor="' + (i === 0 ? 'start' : i === ticks ? 'end' : 'middle') + '">' + lhFmtTime(tm, withDate) + '</text>';
      }

      if (s.t.length) {
        var totalLine = lhStepPath(s.t, s.total, x, y);
        var x0 = x(s.t[0]).toFixed(1), xN = x(s.t[s.t.length - 1]).toFixed(1);
        svg += '<path d="' + totalLine + 'V' + base.toFixed(1) + 'H' + x0 + 'Z" fill="' + LH_COLORS.totalFill + '"/>';
        if (s.via) {
          var viaLine = lhStepPath(s.t, s.via, x, y);
          svg += '<path d="' + viaLine + 'V' + base.toFixed(1) + 'H' + x0 + 'Z" fill="' + LH_COLORS.viaFill + '"/>';
          svg += '<path d="' + viaLine + '" fill="none" stroke="' + LH_COLORS.via + '" stroke-width="2"/>';
        }
        svg += '<path d="' + totalLine + '" fill="none" stroke="' + LH_COLORS.total + '" stroke-width="2"/>';
        if (xN === x0) svg += '<circle cx="' + x0 + '" cy="' + y(s.total[0]).toFixed(1) + '" r="3" fill="' + LH_COLORS.total + '"/>';
      }

      s.markers.forEach(function(m) {
        if (m.source === 'derived' && !lhState.showDerived) return;
        var ms = new Date(m.t).getTime();
        if (ms < s.startMs || ms > s.endMs) return;
        var st = lhMarkerStyle(m);
        var mx = x(ms).toFixed(1);
        var tip = new Date(ms).toISOString().slice(0, 19).replace('T', ' ') + ' UTC: ' + m.label;
        svg += '<g><line x1="' + mx + '" x2="' + mx + '" y1="' + T + '" y2="' + base.toFixed(1) + '" stroke="' + st.color + '" stroke-width="' + st.width + '"' +
          (st.dash ? ' stroke-dasharray="' + st.dash + '"' : '') + ' stroke-opacity="' + st.opacity + '"/>' +
          '<line class="lh-marker-hit" x1="' + mx + '" x2="' + mx + '" y1="' + T + '" y2="' + base.toFixed(1) + '"><title>' + escHtml(tip) + '</title></line></g>';
      });

      svg += '<line id="lh-cross" x1="0" x2="0" y1="' + T + '" y2="' + base.toFixed(1) + '" stroke="var(--muted)" stroke-width="1" visibility="hidden"/>';
      svg += '<rect x="' + L + '" y="' + T + '" width="' + (W - L - R) + '" height="' + (base - T).toFixed(1) + '" fill="transparent" onmousemove="lhHover(event)" onmouseleave="lhHoverEnd()"/>';
      svg += '</svg>';
      lhState.chart = { s: s, W: W, L: L, R: R, x: x };
      return svg;
    }

    function lhHover(evt) {
      var c = lhState.chart;
      var svgEl = document.getElementById('lh-svg');
      var out = document.getElementById('lh-readout');
      if (!c || !svgEl || !out || !c.s.t.length) return;
      var rect = svgEl.getBoundingClientRect();
      var vx = (evt.clientX - rect.left) / rect.width * c.W;
      var ms = c.s.startMs + (vx - c.L) / (c.W - c.L - c.R) * (c.s.endMs - c.s.startMs);
      var idx = 0;
      for (var i = 0; i < c.s.t.length; i++) { if (c.s.t[i] <= ms) idx = i; else break; }
      var cross = document.getElementById('lh-cross');
      cross.setAttribute('x1', vx.toFixed(1));
      cross.setAttribute('x2', vx.toFixed(1));
      cross.setAttribute('visibility', 'visible');
      var txt = new Date(ms).toISOString().slice(0, 19).replace('T', ' ') + ' UTC &middot; ' + c.s.total[idx] + ' ' + c.s.unit;
      if (c.s.via) txt += ' &middot; ' + c.s.via[idx] + ' via AS' + lhState.via;
      out.innerHTML = txt;
      out.style.display = 'block';
    }

    function lhHoverEnd() {
      var cross = document.getElementById('lh-cross');
      var out = document.getElementById('lh-readout');
      if (cross) cross.setAttribute('visibility', 'hidden');
      if (out) out.style.display = 'none';
    }

    function lhTransitLabel(t) {
      var name = t.name ? ' ' + (t.name.length > 28 ? escHtml(t.name.substring(0, 27)) + '&hellip;' : escHtml(t.name)) : '';
      return 'AS' + t.asn + name;
    }

    function lhSummary(s) {
      var parts = [];
      var hms = function(t) { return new Date(t).toISOString().slice(11, 19); };
      var events = s.markers.filter(function(m) { return m.source !== 'derived'; });
      events.forEach(function(m) {
        var word = m.kind === 'withdraw' ? 'withdrawal' : m.kind === 'advertise' ? 're-announcement' : m.label.toLowerCase();
        parts.push(hms(m.t) + ' ' + escHtml(word) + (m.source === 'bulk' ? ' (bulk)' : ''));
      });
      var html = parts.length ? '<div>' + parts.join(' &middot; ') + '</div>' : '';
      var facts = [];
      if (s.via && s.t.length) {
        var pi = 0;
        for (var i = 0; i < s.via.length; i++) if (s.via[i] > s.via[pi]) pi = i;
        if (s.via[pi] > 0) {
          facts.push('At ' + new Date(s.t[pi]).toISOString().slice(11, 16) + ' UTC, ' + s.via[pi] + ' of ' + s.total[pi] + ' visible ' + s.unit +
            ' went via AS' + lhState.via + '.');
        }
      }
      var zero = s.markers.filter(function(m) { return m.kind === 'zero'; });
      if (zero.length) facts.push('The last RIS peer withdrew ' + escHtml(lhState.prefix) + ' at ' + hms(zero[zero.length - 1].t) + '.');
      if (facts.length) html += '<div>' + facts.join(' ') + '</div>';
      if (lhState.source === 'replay') {
        html += '<div>' + s.peersTotal + ' RIS peer sessions &middot; ' + s.eventCount + ' BGP updates in window. ' +
          'Dotted grey lines are bursts inferred from the updates themselves (approximate).</div>';
      } else {
        html += '<div>' + (s.samples || []).length + ' stored samples (written on change plus hourly). Resolution depends on the poller cadence; ' +
          'Radar and RIS peer sets differ, so counts are not comparable across sources.</div>';
      }
      return html;
    }

    function lhRender() {
      var el = document.getElementById('lg-history');
      if (!el) return;
      var html = '<div class="lg-filter-bar lh-filter-bar">';
      html += '<div class="lg-path-toggle">' +
        '<button class="' + (lhState.source === 'replay' ? 'active' : '') + '" onclick="lhSetSource(\\'replay\\')">RIS replay (BGPlay)</button>' +
        '<button class="' + (lhState.source === 'samples' ? 'active' : '') + '" onclick="lhSetSource(\\'samples\\')">Radar samples (stored)</button></div>';
      html += '<div class="lg-path-toggle">';
      Object.keys(LH_PRESETS).forEach(function(p) {
        html += '<button class="' + (lhState.preset === p ? 'active' : '') + '" onclick="lhSetPreset(\\'' + p + '\\')">' + p + '</button>';
      });
      html += '</div>';
      html += '<label>From <input type="datetime-local" id="lh-start" value="' + escAttr(lhState.start) + '"></label>';
      html += '<label>To <input type="datetime-local" id="lh-end" value="' + escAttr(lhState.end) + '"></label>';
      html += '<button onclick="lhApplyCustom()" class="lg-zoom-btn" style="width:auto;padding:0 10px;font-size:12px;height:26px">Apply (UTC)</button>';
      html += '</div>';

      if (lhState.loading) {
        html += '<div class="flex items-center justify-center py-12"><div class="spinner"></div><span class="ml-2 text-xs text-cf-gray">' +
          (lhState.source === 'replay' ? 'Replaying RIS updates from RIPEstat BGPlay (long windows can take a while)...' : 'Loading stored Radar samples...') +
          '</span></div>';
        el.innerHTML = html;
        return;
      }
      if (lhState.error) {
        html += '<div class="text-center py-8 text-red-400 text-xs">' + escHtml(lhState.error) +
          ' <button onclick="lhLoad()" class="text-cf-orange underline">Retry</button></div>';
        el.innerHTML = html;
        return;
      }
      var s = lhSeries();
      if (!s) { el.innerHTML = html; return; }

      var filterHtml = '<div class="lg-filter-bar" style="padding-top:0">';
      if (s.transits.length) {
        filterHtml += '<label>Via ASN <select onchange="lhSetVia(this.value)"><option value="">(none)</option>';
        s.transits.forEach(function(t) {
          filterHtml += '<option value="' + t.asn + '"' + (t.asn === lhState.via ? ' selected' : '') + '>' + lhTransitLabel(t) + ' (peak ' + t.peak + ')</option>';
        });
        filterHtml += '</select></label>';
      }
      if (lhState.source === 'replay') {
        filterHtml += '<label><input type="checkbox" ' + (lhState.showDerived ? 'checked' : '') + ' onchange="lhToggleDerived(this.checked)"> Inferred bursts</label>';
        filterHtml += '<a class="text-cf-orange" style="font-size:12px;margin-left:auto" target="_blank" rel="noopener" href="https://stat.ripe.net/widget/bgplay#w.resource=' +
          encodeURIComponent(lhState.prefix) + '&w.starttime=' + Math.floor(s.startMs / 1000) + '&w.endtime=' + Math.floor(s.endMs / 1000) + '">Open in RIPEstat BGPlay &#x2197;</a>';
      }
      filterHtml += '</div>';
      html += filterHtml;

      var viaT = null;
      s.transits.forEach(function(t) { if (t.asn === lhState.via) viaT = t; });
      html += '<div class="lh-legend">' +
        '<span class="lh-legend-item"><span class="lh-swatch" style="border-color:' + LH_COLORS.total + '"></span>' + s.totalLabel + '</span>' +
        (s.via ? '<span class="lh-legend-item"><span class="lh-swatch" style="border-color:' + LH_COLORS.via + '"></span>Via ' + (viaT ? lhTransitLabel(viaT) : 'AS' + lhState.via) + '</span>' : '') +
        '<span class="lh-legend-item"><span class="lh-swatch lh-swatch-dash" style="border-color:' + LH_COLORS.withdraw + '"></span>Withdrawal</span>' +
        '<span class="lh-legend-item"><span class="lh-swatch" style="border-color:' + LH_COLORS.advertise + '"></span>Announcement</span>' +
        '<span class="lh-legend-item"><span class="lh-swatch lh-swatch-dash" style="border-color:' + LH_COLORS.alert + '"></span>Origin change / alert</span>' +
        '</div>';

      if (!s.t.length) {
        html += '<div class="text-center py-8 text-cf-gray text-xs">' +
          (lhState.source === 'replay' ? 'No RIS data for ' + escHtml(lhState.prefix) + ' in this window.' :
            'No stored Radar samples for ' + escHtml(lhState.prefix) + ' in this window. Samples are recorded by the poller for prefixes in this account.') +
          '</div>';
        el.innerHTML = html;
        return;
      }

      html += '<div class="lh-chart-wrap">' + lhRenderChart(s) + '<div id="lh-readout" class="lh-readout" style="display:none"></div></div>';
      html += '<div class="lh-summary">' + lhSummary(s) + '</div>';
      el.innerHTML = html;
    }

    // ─── Helpers ──────────────────────────────────────────────────
    // Derive a parent prefix's advertisement status from its BGP sub-prefixes.
    // The parent-level advertised field is deprecated by Cloudflare; the flags
    // below come from the stats endpoint's per-prefix child summary.
    //   'pending' | 'advertised' | 'withdrawn' | 'partial' | 'none'
    function parentAdvStatus(p) {
      if (p.approved === 'P') return 'pending';
      var hasAdv = p._has_advertised_child === true;
      var hasWith = p._has_withdrawn_child === true;
      if (hasAdv && hasWith) return 'partial';
      if (hasAdv) return 'advertised';
      if (hasWith) return 'withdrawn';
      return 'none';
    }

    function statusBadgeHtml(p) {
      switch (parentAdvStatus(p)) {
        case 'pending': return '<span class="badge-pending">Pending Approval</span>';
        case 'advertised': return '<span class="badge-advertised">Advertised</span>';
        case 'partial': return '<span class="badge-partial">Partial</span>';
        case 'withdrawn': return '<span class="badge-withdrawn">Withdrawn</span>';
        default: return '<span class="badge-unknown">Unknown</span>';
      }
    }

    // Advertisement badge for a single BGP sub-prefix (based on its on_demand state).
    function bgpStatusBadgeHtml(advertised) {
      if (advertised === true) return '<span class="badge-advertised">Advertised</span>';
      if (advertised === false) return '<span class="badge-withdrawn">Withdrawn</span>';
      return '<span class="badge-unknown">Unknown</span>';
    }

    // Badge for a BGP sub-prefix, derived from its own on_demand.advertised flag.
    // (statusBadgeHtml expects a parent prefix object, so it cannot be reused here.)
    function bgpStatusBadgeHtml(advertised) {
      if (advertised === true) return '<span class="badge-advertised">Advertised</span>';
      if (advertised === false) return '<span class="badge-withdrawn">Withdrawn</span>';
      return '<span class="badge-unknown">Unknown</span>';
    }

    // A prefix can be advertised/withdrawn (via in-row toggle or bulk multi-select) only when:
    //  - on-demand advertisement is enabled for it (i.e. it has BGP bindings), AND
    //  - it is not locked, AND
    //  - it is not pending approval, AND
    //  - it has BGP sub-prefixes whose advertisement state is known
    function canToggleAdvertisement(p) {
      return p.on_demand_enabled === true &&
        p.on_demand_locked !== true &&
        p.approved !== 'P' &&
        (p._has_advertised_child === true || p._has_withdrawn_child === true);
    }

    // Human-readable reason why a prefix cannot be advertised/withdrawn (for tooltips).
    function toggleDisabledReason(p) {
      if (p.on_demand_locked) return 'locked';
      if (p.approved === 'P') return 'pending approval';
      if (!p.on_demand_enabled) return 'no BGP bindings / on-demand not enabled';
      if (p._has_advertised_child !== true && p._has_withdrawn_child !== true) return 'inactive (no BGP routes)';
      return '';
    }

    function validationTooltipText(state, type) {
      var s = (state || '').toLowerCase();
      if (type === 'irr') {
        if (s === 'valid') return 'IRR record found. A valid route/route6 object exists in the Internet Routing Registry with the correct origin ASN for this prefix.';
        if (s === 'invalid') return 'IRR validation failed. The route object in the IRR has a mismatched origin ASN or other inconsistency. Update your IRR record to match the configured ASN.';
        if (s === 'pending') return 'IRR validation is pending. Cloudflare is checking the Internet Routing Registry for a matching route object. This may take a few minutes.';
        if (s === 'missing') return 'No IRR record found. Create a route/route6 object in your Regional Internet Registry (RIR) with the correct origin ASN for this prefix.';
        if (s === 'mismatch_asn') return 'IRR record has a mismatched ASN. The origin ASN in your IRR route object does not match the ASN configured for this prefix. Update the IRR record or prefix ASN.';
        return 'IRR validation status: ' + escHtml(state) + '.';
      }
      if (type === 'rpki') {
        if (s === 'valid') return 'RPKI ROA found. A valid Route Origin Authorization exists that authorizes this prefix to be announced by the configured ASN.';
        if (s === 'invalid') return 'RPKI validation failed. The ROA for this prefix is invalid or conflicts with the configured ASN. Check your ROA configuration at your RIR.';
        if (s === 'pending') return 'RPKI validation is pending. Cloudflare is verifying the Route Origin Authorization for this prefix. This may take a few minutes.';
        if (s === 'missing') return 'No ROA found. Create a Route Origin Authorization (ROA) at your Regional Internet Registry (RIR) for this prefix and ASN.';
        if (s === 'mismatch_asn') return 'RPKI ROA has a mismatched ASN. The authorized ASN in the ROA does not match the ASN configured for this prefix.';
        return 'RPKI validation status: ' + escHtml(state) + '.';
      }
      return '';
    }

    function validationBadge(state, type, cidr, accountId) {
      var badge;
      if (!state) {
        badge = '<span class="badge-unknown">—</span>';
      } else {
        var s = state.toLowerCase();
        if (s === 'valid') badge = '<span class="badge-valid">Valid</span>';
        else if (s === 'invalid') badge = '<span class="badge-invalid">Invalid</span>';
        else if (s === 'pending') badge = '<span class="badge-pending">Pending</span>';
        else badge = '<span class="badge-unknown">' + escHtml(state) + '</span>';
      }
      if (type === 'rpki' && cidr) {
        return '<span class="validation-hover" onmouseenter="showRpkiDetails(\\'' + escAttr(cidr) + '\\',\\'' + escAttr(state || '') + '\\',\\'' + escAttr(accountId || '') + '\\',this)">' + badge + '<span class="validation-tip">' + validationTooltipText(state, type) + '</span></span>';
      }
      if (type) {
        var tip = validationTooltipText(state, type);
        return '<span class="validation-hover">' + badge + '<span class="validation-tip">' + tip + '</span></span>';
      }
      return badge;
    }

    // ─── Activity Log ───────────────────────────────────────────
    function toggleActivityLog() {
      activityLogExpanded = !activityLogExpanded;
      var body = document.getElementById('activity-log-body');
      var chevron = document.getElementById('activity-log-chevron');
      var hint = document.getElementById('activity-log-hint');
      var refreshBtn = document.getElementById('activity-log-refresh');
      var sourceSel = document.getElementById('activity-log-source');
      var actionSel = document.getElementById('activity-log-action');
      var componentSel = document.getElementById('activity-log-component');
      var windowSel = document.getElementById('activity-log-window');
      var accountSel = document.getElementById('activity-log-account');
      if (activityLogExpanded) {
        body.classList.remove('hidden');
        chevron.classList.add('open');
        if (hint) hint.textContent = 'Click to collapse';
        if (refreshBtn) refreshBtn.classList.remove('hidden');
        if (sourceSel) sourceSel.classList.remove('hidden');
        if (actionSel) actionSel.classList.remove('hidden');
        if (componentSel) componentSel.classList.remove('hidden');
        if (windowSel) windowSel.classList.remove('hidden');
        if (accountSel && savedAccounts.length > 1) accountSel.classList.remove('hidden');
        if (!activityLogLoaded) loadActivityLog();
      } else {
        body.classList.add('hidden');
        chevron.classList.remove('open');
        if (hint) hint.textContent = 'Click to expand';
        if (refreshBtn) refreshBtn.classList.add('hidden');
        if (sourceSel) sourceSel.classList.add('hidden');
        if (actionSel) actionSel.classList.add('hidden');
        if (componentSel) componentSel.classList.add('hidden');
        if (windowSel) windowSel.classList.add('hidden');
        if (accountSel) accountSel.classList.add('hidden');
      }
    }

    async function loadActivityLog() {
      var loadGeneration = ++activityLoadGeneration;
      try {
        var params = [];
        if (activityAccountId) params.push('account_id=' + encodeURIComponent(activityAccountId));
        params.push('days=' + encodeURIComponent(activityLogDays));
        var url = '/api/activity?' + params.join('&');
        var resp = await fetch(url);
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load activity log');
        if (loadGeneration !== activityLoadGeneration) return;
        activityLogLoaded = true;
        activityLogEntries = data.activity || [];
        activityLogAuditError = data.audit_error || '';
        updateActivityLogActionFilter(activityLogEntries);
        updateActivityLogComponentFilter(activityLogEntries);
        renderActivityLog(activityLogEntries);
      } catch (e) {
        if (loadGeneration !== activityLoadGeneration) return;
        activityLogLoaded = false;
        document.getElementById('activity-log-content').innerHTML =
          '<div class="px-4 py-8 text-center text-red-400 text-xs">Failed to load activity log: ' + escHtml(e && e.message ? e.message : e) + '</div>';
      }
    }

    function setActivityLogSource(value) {
      activityLogSource = value;
      renderActivityLog(activityLogEntries);
    }

    function setActivityLogAction(value) {
      activityLogAction = value;
      renderActivityLog(activityLogEntries);
    }

    function setActivityLogComponent(value) {
      activityLogComponent = value;
      renderActivityLog(activityLogEntries);
    }

    function setActivityLogDays(value) {
      activityLogDays = parseInt(value, 10) || 30;
      loadActivityLog();
    }

    function toggleActivityLogSort() {
      activityLogSortDir = activityLogSortDir === 'desc' ? 'asc' : 'desc';
      renderActivityLog(activityLogEntries);
    }

    function activityLogActionLabel(action) {
      return formatActionBadge(action)
        .replace(/<[^>]*>/g, '')
        .trim() || action;
    }

    function updateActivityLogActionFilter(entries) {
      var sel = document.getElementById('activity-log-action');
      if (!sel) return;
      var labels = {};
      (entries || []).forEach(function(e) {
        var label = activityLogActionLabel(e.action);
        if (label) labels[label] = true;
      });
      var sorted = Object.keys(labels).sort();
      var current = activityLogAction;
      var html = '<option value="all">All actions</option>';
      sorted.forEach(function(label) {
        html += '<option value="' + escAttr(label) + '">' + escHtml(label) + '</option>';
      });
      sel.innerHTML = html;
      // Preserve the current selection if still available, else reset to all.
      if (current !== 'all' && !labels[current]) activityLogAction = 'all';
      sel.value = activityLogAction;
    }

    function updateActivityLogComponentFilter(entries) {
      var sel = document.getElementById('activity-log-component');
      if (!sel) return;
      var labels = {};
      (entries || []).forEach(function(e) {
        var label = activityComponentLabel(e);
        if (label) labels[label] = true;
      });
      var sorted = Object.keys(labels).sort();
      var current = activityLogComponent;
      var html = '<option value="all">All components</option>';
      sorted.forEach(function(label) {
        html += '<option value="' + escAttr(label) + '">' + escHtml(label) + '</option>';
      });
      sel.innerHTML = html;
      // Preserve the current selection if still available, else reset to all.
      if (current !== 'all' && !labels[current]) activityLogComponent = 'all';
      sel.value = activityLogComponent;
    }

    function refreshActivityLog() {
      if (activityLogExpanded) loadActivityLog();
    }

    function formatActionBadge(action) {
      var map = {
        'advertise': { label: 'Advertisement', css: 'al-badge-green' },
        'withdraw': { label: 'Withdrawal', css: 'al-badge-red' },
        'bulk_advertise': { label: 'Bulk Advertisement', css: 'al-badge-green' },
        'bulk_withdraw': { label: 'Bulk Withdrawal', css: 'al-badge-red' },
        'create_prefix': { label: 'Create', css: 'al-badge-blue' },
        'delete_prefix': { label: 'Delete', css: 'al-badge-red' },
        'create_bgp_prefix': { label: 'Create', css: 'al-badge-blue' },
        'delete_bgp_prefix': { label: 'Delete', css: 'al-badge-red' },
        'create_binding': { label: 'Create', css: 'al-badge-blue' },
        'delete_binding': { label: 'Delete', css: 'al-badge-red' },
        'binding_active': { label: 'Active', css: 'al-badge-green' },
        'binding_stalled': { label: 'Stalled', css: 'al-badge-yellow' },
        'create_delegation': { label: 'Create', css: 'al-badge-blue' },
        'delete_delegation': { label: 'Delete', css: 'al-badge-red' },
        'create_address_map': { label: 'Create', css: 'al-badge-blue' },
        'update_address_map': { label: 'Update', css: 'al-badge-gray' },
        'delete_address_map': { label: 'Delete', css: 'al-badge-red' },
        'update_description': { label: 'Update', css: 'al-badge-gray' },
        'rir_ensure_route': { label: 'Prefix Validation', css: 'al-badge-yellow' },
        'rir_ensure_autnum': { label: 'Prefix Validation', css: 'al-badge-yellow' },
        'validate': { label: 'IRR Validation', css: 'al-badge-yellow' },
        'external_advertise': { label: 'Ext. Advertisement', css: 'al-badge-green' },
        'external_withdraw': { label: 'Ext. Withdrawal', css: 'al-badge-red' },
        'external_origin_change': { label: 'Origin Change', css: 'al-badge-yellow' },
        'propagation_low_visibility': { label: 'Low Visibility', css: 'al-badge-yellow' },
        'propagation_unexpected_transit': { label: 'Unexpected Transit', css: 'al-badge-yellow' },
        'propagation_stale_routes': { label: 'Stale Routes', css: 'al-badge-red' },
        'webhook_advertise': { label: 'Webhook Advert.', css: 'al-badge-green' },
        'webhook_withdraw': { label: 'Webhook Withdrawal', css: 'al-badge-red' },
        'webhook_event': { label: 'Webhook Event', css: 'al-badge-gray' },
        'create': { label: 'Create', css: 'al-badge-blue' },
        'update': { label: 'Update', css: 'al-badge-gray' },
        'delete': { label: 'Delete', css: 'al-badge-red' },
        'view': { label: 'View', css: 'al-badge-gray' }
      };
      var info = map[action] || { label: action, css: 'al-badge-gray' };
      return '<span class="al-badge ' + info.css + '">' + escHtml(info.label) + '</span>';
    }

    // Derive the affected component for an activity entry. Local/webhook/radar
    // rows categorize by their action; Cloudflare audit rows use resource_type.
    function activityComponent(e) {
      var actionMap = {
        'create_prefix': 'Prefixes', 'delete_prefix': 'Prefixes', 'batch_create_prefix': 'Prefixes',
        'update_description': 'Prefixes', 'validate': 'Prefixes',
        'advertise': 'Prefixes', 'withdraw': 'Prefixes',
        'bulk_advertise': 'Prefixes', 'bulk_withdraw': 'Prefixes',
        'prefix_cap_reached': 'Prefixes', 'prefix_cap_threshold': 'Prefixes',
        'external_advertise': 'Prefixes', 'external_withdraw': 'Prefixes', 'external_origin_change': 'Prefixes',
        'propagation_low_visibility': 'Prefixes', 'propagation_unexpected_transit': 'Prefixes', 'propagation_stale_routes': 'Prefixes',
        'webhook_advertise': 'Prefixes', 'webhook_withdraw': 'Prefixes',
        'create_bgp_prefix': 'Prefixes', 'delete_bgp_prefix': 'Prefixes',
        'create_binding': 'SVC Bindings', 'delete_binding': 'SVC Bindings',
        'binding_active': 'SVC Bindings', 'binding_stalled': 'SVC Bindings',
        'create_delegation': 'Delegations', 'delete_delegation': 'Delegations',
        'create_address_map': 'Address Maps', 'update_address_map': 'Address Maps', 'delete_address_map': 'Address Maps',
        'rir_ensure_route': 'RIR', 'rir_ensure_autnum': 'RIR'
      };
      var cssMap = {
        'Prefixes': 'al-badge-blue',
        'SVC Bindings': 'al-badge-green',
        'Delegations': 'al-badge-yellow',
        'Address Maps': 'al-badge-blue',
        'RIR': 'al-badge-yellow',
        'Cloudflare': 'al-badge-gray',
        'Other': 'al-badge-gray'
      };
      var label;
      if (e.source === 'audit') {
        var rt = String(e.resource_type || '').toLowerCase();
        if (rt.indexOf('address_map') !== -1 || rt.indexOf('addressmap') !== -1) label = 'Address Maps';
        else if (rt.indexOf('binding') !== -1 || rt.indexOf('service') !== -1) label = 'SVC Bindings';
        else if (rt.indexOf('delegation') !== -1) label = 'Delegations';
        else if (rt.indexOf('prefix') !== -1) label = 'Prefixes';
        else label = 'Cloudflare';
      } else {
        label = actionMap[e.action] || 'Other';
      }
      return { label: label, css: cssMap[label] || 'al-badge-gray' };
    }

    function activityComponentLabel(e) {
      return activityComponent(e).label;
    }

    function formatComponentBadge(e) {
      var info = activityComponent(e);
      return '<span class="al-badge ' + info.css + '">' + escHtml(info.label) + '</span>';
    }

    function sourceBadge(source) {
      if (source === 'audit') {
        return '<span class="al-badge al-badge-yellow">Audit</span>';
      }
      if (source === 'webhook') {
        return '<span class="al-badge al-badge-green">Webhook</span>';
      }
      if (source === 'radar') {
        return '<span class="al-badge al-badge-yellow">Radar</span>';
      }
      return '<span class="al-badge al-badge-blue">Local</span>';
    }

    function activityActorHtml(e) {
      if (e.source === 'audit') {
        var who = e.actor_email || e.actor_type || 'unknown';
        var html = '<div class="font-mono">' + escHtml(who) + '</div>';
        var meta = [];
        if (e.actor_context) meta.push(e.actor_context);
        if (e.actor_ip) meta.push(e.actor_ip);
        if (meta.length) html += '<div class="text-[10px] text-cf-gray">' + escHtml(meta.join(' · ')) + '</div>';
        return html;
      }
      return '<span class="font-mono">' + escHtml(e.user_email || '') + '</span>';
    }

    function formatActivityTime(dateStr) {
      try {
        var value = String(dateStr || '');
        var normalized = /[zZ]|[+-]\\d\\d:?\\d\\d$/.test(value) ? value : value.replace(' ', 'T') + 'Z';
        var d = new Date(normalized);
        if (isNaN(d.getTime())) return value;
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) +
          ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      } catch (e) {
        return dateStr;
      }
    }

    function activityLogTs(v) {
      var s = String(v || '');
      var norm = /[zZ]|[+-]\\d\\d:?\\d\\d$/.test(s) ? s : s.replace(' ', 'T') + 'Z';
      var t = new Date(norm).getTime();
      return isNaN(t) ? 0 : t;
    }

    function renderActivityLog(entries) {
      var filtered = (entries || []).filter(function(e) {
        var sourceOk = activityLogSource === 'all' || (e.source || 'local') === activityLogSource;
        var actionOk = activityLogAction === 'all' || activityLogActionLabel(e.action) === activityLogAction;
        var componentOk = activityLogComponent === 'all' || activityComponentLabel(e) === activityLogComponent;
        var accountOk = activityAccountId === 'all' || !activityAccountId || e.account_id === activityAccountId;
        return sourceOk && actionOk && componentOk && accountOk;
      });

      filtered.sort(function(a, b) {
        var diff = activityLogTs(a.created_at) - activityLogTs(b.created_at);
        return activityLogSortDir === 'asc' ? diff : -diff;
      });

      var countEl = document.getElementById('activity-log-count');
      if (countEl) {
        countEl.textContent = filtered.length;
        countEl.classList.toggle('hidden', filtered.length === 0);
      }

      var banner = '';
      if (activityLogAuditError && activityLogSource !== 'local') {
        banner = '<div class="px-4 py-2 text-[11px] text-red-500 border-b border-cf-border" style="background:rgba(234,179,8,0.08)">' +
          '&#9888; Audit log unavailable: ' + escHtml(activityLogAuditError) +
          '. Verify the account, token permissions, and Audit Logs API availability.</div>';
      }

      if (filtered.length === 0) {
        document.getElementById('activity-log-content').innerHTML = banner +
          '<div class="px-4 py-8 text-center text-cf-gray text-xs">' +
          '<svg class="w-6 h-6 mx-auto mb-2 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>' +
          'No activity recorded yet</div>';
        return;
      }

      var sortArrow = activityLogSortDir === 'asc' ? ' &#9650;' : ' &#9660;';
      var showAccounts = activityAccountId === 'all' && savedAccounts.length > 1;
      var html = banner + '<table class="w-full text-xs">' +
        '<thead><tr class="border-b border-cf-border text-left">' +
        (showAccounts ? '<th class="px-3 py-2.5 text-cf-gray font-medium">Account</th>' : '') +
        '<th class="px-4 py-2.5 text-cf-gray font-medium cursor-pointer select-none hover:text-cf-orange transition" style="min-width:150px" onclick="toggleActivityLogSort()" title="Sort by date">Date / Time' + sortArrow + '</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium" style="min-width:70px">Source</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium" style="min-width:110px">Component</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium" style="min-width:140px">Action</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium">Details</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium" style="min-width:140px">User / Actor</th>' +
        '</tr></thead><tbody>';

      for (var i = 0; i < filtered.length; i++) {
        var e = filtered[i];
        html += '<tr class="al-row">' +
          (showAccounts ? '<td class="px-3 py-2.5">' + accountBadge(e.account_id, e.account_label) + '</td>' : '') +
          '<td class="px-4 py-2.5 text-cf-gray whitespace-nowrap">' + formatActivityTime(e.created_at) + '</td>' +
          '<td class="px-3 py-2.5">' + sourceBadge(e.source) + '</td>' +
          '<td class="px-3 py-2.5">' + formatComponentBadge(e) + '</td>' +
          '<td class="px-3 py-2.5">' + formatActionBadge(e.action) + '</td>' +
          '<td class="px-3 py-2.5" style="color:var(--text-primary)">' + escHtml(e.details) + '</td>' +
          '<td class="px-3 py-2.5 text-cf-gray">' + activityActorHtml(e) + '</td>' +
          '</tr>';
      }

      html += '</tbody></table>';
      document.getElementById('activity-log-content').innerHTML = html;
    }

    // ─── Notifications Queue ─────────────────────────────────────
    function toggleNotifQueue() {
      notifQueueExpanded = !notifQueueExpanded;
      var body = document.getElementById('notif-queue-body');
      var chevron = document.getElementById('notif-queue-chevron');
      var hint = document.getElementById('notif-queue-hint');
      var refreshBtn = document.getElementById('notif-queue-refresh');
      var accountSel = document.getElementById('notif-queue-account');
      if (notifQueueExpanded) {
        body.classList.remove('hidden');
        chevron.classList.add('open');
        if (hint) hint.textContent = 'Click to collapse';
        if (refreshBtn) refreshBtn.classList.remove('hidden');
        if (accountSel && savedAccounts.length > 1) accountSel.classList.remove('hidden');
        if (!notifQueueLoaded) loadNotifQueue();
      } else {
        body.classList.add('hidden');
        chevron.classList.remove('open');
        if (hint) hint.textContent = 'Click to expand';
        if (refreshBtn) refreshBtn.classList.add('hidden');
        if (accountSel) accountSel.classList.add('hidden');
      }
    }

    async function loadNotifQueue() {
      var loadGeneration = ++notifLoadGeneration;
      try {
        var params = notifAccountId && notifAccountId !== 'all' ? '?account_id=' + encodeURIComponent(notifAccountId) : '';
        var resp = await fetch('/api/notifications/log' + params);
        var data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Failed to load notifications');
        if (loadGeneration !== notifLoadGeneration) return;
        notifQueueLoaded = true;
        notifQueueEntries = data.log || [];
        renderNotifQueue(notifQueueEntries);
      } catch (e) {
        if (loadGeneration !== notifLoadGeneration) return;
        notifQueueLoaded = false;
        document.getElementById('notif-queue-content').innerHTML =
          '<div class="px-4 py-8 text-center text-red-400 text-xs">Failed to load notifications: ' + escHtml(e && e.message ? e.message : e) + '</div>';
      }
    }

    function refreshNotifQueue() {
      if (notifQueueExpanded) loadNotifQueue();
    }

    function notifStatusBadge(status) {
      var map = {
        'queued': { label: 'Queued', css: 'al-badge-gray' },
        'sent': { label: 'Sent', css: 'al-badge-green' },
        'retrying': { label: 'Retrying', css: 'al-badge-yellow' },
        'failed': { label: 'Failed', css: 'al-badge-red' },
        'dead_letter': { label: 'Dead Letter', css: 'al-badge-red' }
      };
      var info = map[status] || { label: status, css: 'al-badge-gray' };
      return '<span class="al-badge ' + info.css + '">' + escHtml(info.label) + '</span>';
    }

    function renderNotifQueue(entries) {
      entries = (entries || []).filter(function(e) { return notifAccountId === 'all' || !notifAccountId || e.account_id === notifAccountId; });
      var showAccounts = notifAccountId === 'all' && savedAccounts.length > 1;
      var sent = 0, failed = 0;
      entries.forEach(function(e) {
        if (e.status === 'sent') sent++;
        else if (e.status === 'failed' || e.status === 'dead_letter') failed++;
      });
      var okEl = document.getElementById('notif-queue-count-ok');
      var failEl = document.getElementById('notif-queue-count-fail');
      if (okEl) { okEl.textContent = sent + ' sent'; okEl.classList.toggle('hidden', sent === 0); }
      if (failEl) { failEl.textContent = failed + ' failed'; failEl.classList.toggle('hidden', failed === 0); }
      if (entries.length === 0) {
        document.getElementById('notif-queue-content').innerHTML =
          '<div class="px-4 py-8 text-center text-cf-gray text-xs">No notifications yet</div>';
        return;
      }
      var html = '<table class="w-full text-xs">' +
        '<thead><tr class="border-b border-cf-border text-left">' +
        (showAccounts ? '<th class="px-3 py-2.5 text-cf-gray font-medium">Account</th>' : '') +
        '<th class="px-4 py-2.5 text-cf-gray font-medium" style="min-width:150px">Time</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium">Event</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium">Channel</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium">Status</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium">Attempts</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium">Detail / Error</th>' +
        '<th class="px-3 py-2.5 text-cf-gray font-medium"></th>' +
        '</tr></thead><tbody>';
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var canRetry = (e.status === 'dead_letter' || e.status === 'failed');
        var detail = e.error ? ('<span class="text-red-400">' + escHtml(e.error) + '</span>') : escHtml(e.title || e.details || '');
        html += '<tr class="al-row">' +
          (showAccounts ? '<td class="px-3 py-2.5">' + accountBadge(e.account_id, e.account_label) + '</td>' : '') +
          '<td class="px-4 py-2.5 text-cf-gray whitespace-nowrap">' + formatActivityTime(e.created_at) + '</td>' +
          '<td class="px-3 py-2.5">' + formatActionBadge(e.event_type) + '</td>' +
          '<td class="px-3 py-2.5 text-cf-gray">' + escHtml(e.channel_type) + '</td>' +
          '<td class="px-3 py-2.5">' + notifStatusBadge(e.status) + '</td>' +
          '<td class="px-3 py-2.5 text-cf-gray">' + (e.attempts || 0) + '</td>' +
          '<td class="px-3 py-2.5">' + detail + '</td>' +
          '<td class="px-3 py-2.5">' + (canRetry ? '<button onclick="retryNotif(' + e.id + ')" class="text-[10px] text-cf-orange hover:underline">Retry</button>' : '') + '</td>' +
          '</tr>';
      }
      html += '</tbody></table>';
      document.getElementById('notif-queue-content').innerHTML = html;
    }

    async function retryNotif(id) {
      var resp = await fetch('/api/notifications/log/' + id + '/retry', { method: 'POST' });
      if (resp.ok) { await loadNotifQueue(); showInlineMsg('notif-queue-msg', 'Retry queued.', 'success'); }
      else { var d = await resp.json(); showInlineMsg('notif-queue-msg', d.error || 'Retry failed', 'error'); }
    }

    function extractTags(desc) {
      if (!desc) return [];
      var matches = desc.match(/(?:^|\\s)#([a-zA-Z0-9_-]+)/g);
      if (!matches) return [];
      return matches.map(function(m) { return m.trim().slice(1).toLowerCase(); });
    }

    function renderDescriptionWithTags(desc) {
      if (!desc) return escHtml('—');
      return escHtml(desc).replace(/(^|\\s)#([a-zA-Z0-9_-]+)/g, function(match, space, tag) {
        return space + '<span class="badge-tag" onclick="event.stopPropagation();filterByTag(\\'' + escAttr(tag.toLowerCase()) + '\\')">#' + escHtml(tag) + '</span>';
      });
    }

    function filterByTag(tag) {
      var sel = document.getElementById('filter-tag');
      if (sel) {
        sel.value = tag;
        applyFilters();
      }
    }

    function escHtml(s) {
      if (!s) return '';
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function escAttr(s) {
      return escHtml(s).replace(/'/g, '&#39;');
    }

    // ─── Secret reveal (press-and-hold eye on token/password/API-key fields) ──
    // Mirrors server-side maskToken so values re-mask consistently on release.
    function maskSecret(v) {
      if (!v) return '';
      if (v.length < 8) return '••••••••';
      return v.slice(0, 4) + '••••' + v.slice(-4);
    }

    var _secretEyeIcons =
      '<span class="secret-eye-on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg></span>' +
      '<span class="secret-eye-off"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg></span>';

    // Build an eye button. extraAttrs is a string of pre-escaped HTML attributes.
    function secretEyeHtml(extraAttrs) {
      return '<button type="button" class="secret-eye" tabindex="0" aria-label="Show secret (press and hold)" title="Press and hold to reveal"' +
        (extraAttrs ? ' ' + extraAttrs : '') + '>' + _secretEyeIcons + '</button>';
    }

    // Read-only masked value + eye. mask is already-masked text; url returns the
    // full secret ({ <field>: ... } or { secret: ... }) for the owner on demand.
    function secretDisplayHtml(mask, url, field, valueClass) {
      var cls = 'secret-value font-mono' + (valueClass ? ' ' + valueClass : '');
      return '<span class="secret-display">' +
        '<span class="' + cls + '" data-mask="' + escAttr(mask) + '">' + escHtml(mask) + '</span>' +
        secretEyeHtml('data-secret-target="display" data-reveal-url="' + escAttr(url) + '" data-reveal-field="' + escAttr(field || '') + '"') +
        '</span>';
    }

    (function initSecretReveal() {
      var active = null;

      function findInput(btn) {
        var wrap = btn.closest ? btn.closest('.secret-wrap') : null;
        if (wrap) { var inp = wrap.querySelector('input'); if (inp) return inp; }
        var id = btn.getAttribute('data-secret-input');
        return id ? document.getElementById(id) : null;
      }

      function valueEl(btn) {
        var host = btn.parentElement;
        return host ? host.querySelector('.secret-value') : null;
      }

      function revealDisplay(btn) {
        var el = valueEl(btn);
        if (!el) return;
        var cached = el.getAttribute('data-full');
        if (cached !== null) { if (active === btn) el.textContent = cached; return; }
        var url = btn.getAttribute('data-reveal-url');
        if (!url) return;
        var field = btn.getAttribute('data-reveal-field') || '';
        el.textContent = '…';
        fetch(url, { headers: { 'Accept': 'application/json' } })
          .then(function(r) { return r.ok ? r.json() : null; })
          .then(function(d) {
            var full = '';
            if (d) full = (field && d[field] != null) ? d[field] : (d.secret != null ? d.secret : '');
            full = full || '';
            el.setAttribute('data-full', full);
            if (active === btn) el.textContent = full || (el.getAttribute('data-mask') || '');
          })
          .catch(function() { if (active === btn) el.textContent = el.getAttribute('data-mask') || ''; });
      }

      function revealInputSecret(btn, inp) {
        // Prefilled edit fields hold a masked placeholder; fetch the real secret.
        var url = btn.getAttribute('data-reveal-url');
        var val = inp.value || '';
        if (!url || val.indexOf('•') === -1) return;
        var field = btn.getAttribute('data-reveal-field') || '';
        fetch(url, { headers: { 'Accept': 'application/json' } })
          .then(function(r) { return r.ok ? r.json() : null; })
          .then(function(d) {
            var full = '';
            if (d) full = (field && d[field] != null) ? d[field] : (d.secret != null ? d.secret : '');
            if (active === btn && full) { inp.setAttribute('data-revealed-tmp', '1'); inp.value = full; }
          })
          .catch(function() {});
      }

      function reveal(btn) {
        if (!btn || btn === active) return;
        hide();
        active = btn;
        btn.classList.add('revealed');
        if (btn.getAttribute('data-secret-target') === 'display') {
          revealDisplay(btn);
        } else {
          var inp = findInput(btn);
          if (inp) {
            inp.setAttribute('data-prev-type', inp.getAttribute('type') || 'password');
            inp.setAttribute('data-prev-value', inp.value || '');
            inp.type = 'text';
            revealInputSecret(btn, inp);
          }
        }
      }

      function hide() {
        if (!active) return;
        var btn = active; active = null;
        btn.classList.remove('revealed');
        if (btn.getAttribute('data-secret-target') === 'display') {
          var el = valueEl(btn);
          if (el) el.textContent = el.getAttribute('data-mask') || '';
        } else {
          var inp = findInput(btn);
          if (inp) {
            inp.type = inp.getAttribute('data-prev-type') || 'password';
            // Restore the masked placeholder we temporarily swapped in on reveal.
            if (inp.getAttribute('data-revealed-tmp')) {
              inp.value = inp.getAttribute('data-prev-value') || '';
              inp.removeAttribute('data-revealed-tmp');
            }
          }
        }
      }

      function eyeAt(target) { return target && target.closest ? target.closest('.secret-eye') : null; }

      document.addEventListener('pointerdown', function(e) {
        var btn = eyeAt(e.target);
        if (btn) { e.preventDefault(); reveal(btn); }
      });
      document.addEventListener('pointerup', function() { hide(); });
      document.addEventListener('pointercancel', function() { hide(); });
      document.addEventListener('pointerleave', function(e) {
        var btn = eyeAt(e.target);
        if (btn && btn === active) hide();
      }, true);
      document.addEventListener('contextmenu', function(e) {
        if (eyeAt(e.target)) e.preventDefault();
      });
      document.addEventListener('keydown', function(e) {
        if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Spacebar') return;
        var el = document.activeElement;
        if (el && el.classList && el.classList.contains('secret-eye')) { e.preventDefault(); reveal(el); }
      });
      document.addEventListener('keyup', function(e) {
        if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Spacebar') return;
        hide();
      });
      document.addEventListener('blur', function(e) {
        var btn = eyeAt(e.target);
        if (btn && btn === active) hide();
      }, true);
      window.addEventListener('blur', function() { hide(); });
    })();

    // ─── Copy to clipboard helpers ──────────────────────────────
    var _copySvg = '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" stroke-width="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke-width="2"/></svg>';

    function copyIcon(text) {
      return '<button onclick="copyToClipboard(this,\\'' + escAttr(text) + '\\')" class="inline-flex items-center justify-center p-0.5 rounded hover:bg-white/10 text-cf-gray hover:text-cf-orange transition" title="Copy to clipboard" aria-label="Copy to clipboard">' + _copySvg + '</button>';
    }

    function copyBlockBtn() {
      return '<button onclick="copyBlockToClipboard(this)" class="absolute top-1 right-1 inline-flex items-center justify-center p-1 rounded hover:bg-white/10 text-cf-gray hover:text-cf-orange transition" title="Copy to clipboard" aria-label="Copy to clipboard">' + _copySvg + '</button>';
    }

    function copyToClipboard(btn, text) {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function() {
        var orig = btn.title;
        btn.title = 'Copied!';
        btn.classList.add('text-green-400');
        btn.classList.remove('text-cf-gray');
        setTimeout(function() {
          btn.title = orig;
          btn.classList.remove('text-green-400');
          btn.classList.add('text-cf-gray');
        }, 1500);
      });
    }

    function copyBlockToClipboard(btn) {
      var block = btn.parentNode;
      var code = block.querySelector('code') || block;
      var text = code.textContent || '';
      copyToClipboard(btn, text);
    }

    // ─── Copy-on-selection floating button ───────────────────────
    var _selCopyText = '';
    var _selCopyResetTimer = null;

    function _updateSelCopyBtn() {
      var btn = document.getElementById('sel-copy-btn');
      if (!btn) return;
      var sel = window.getSelection();
      var text = sel ? String(sel.toString()).trim() : '';
      if (text && btn.contains(sel && sel.anchorNode)) return;
      if (text && sel.rangeCount > 0) {
        _selCopyText = text;
        var rect = sel.getRangeAt(0).getBoundingClientRect();
        if (!rect || (rect.width === 0 && rect.height === 0)) {
          btn.classList.remove('visible');
          return;
        }
        var left = Math.min(Math.max(rect.left + rect.width / 2, 60), window.innerWidth - 60);
        var top = rect.top;
        if (top < 44) {
          btn.style.transform = 'translate(-50%, 8px)';
          top = rect.bottom;
        } else {
          btn.style.transform = 'translate(-50%, calc(-100% - 8px))';
        }
        btn.style.left = left + 'px';
        btn.style.top = top + 'px';
        btn.classList.add('visible');
      } else {
        _selCopyText = '';
        btn.classList.remove('visible');
      }
    }

    function copySelectionText() {
      if (!_selCopyText || !navigator.clipboard) return;
      navigator.clipboard.writeText(_selCopyText).then(function() {
        var btn = document.getElementById('sel-copy-btn');
        var label = document.getElementById('sel-copy-label');
        if (!btn || !label) return;
        label.textContent = 'Copied!';
        btn.classList.add('copied');
        if (_selCopyResetTimer) clearTimeout(_selCopyResetTimer);
        _selCopyResetTimer = setTimeout(function() {
          label.textContent = 'Copy';
          btn.classList.remove('copied');
        }, 1500);
      });
    }

    document.addEventListener('selectionchange', _updateSelCopyBtn);

    // Suppress the click that ends a drag-selection so row toggles / re-renders
    // don't fire and wipe out the text the user just highlighted.
    var _selMouseDown = null;
    document.addEventListener('mousedown', function(e) {
      if (e.target.closest('#sel-copy-btn')) return;
      _selMouseDown = { x: e.clientX, y: e.clientY };
    }, true);
    document.addEventListener('click', function(e) {
      if (e.target.closest('#sel-copy-btn')) return;
      var sel = window.getSelection();
      var hasSel = sel && String(sel.toString()).trim().length > 0;
      var moved = _selMouseDown && (Math.abs(e.clientX - _selMouseDown.x) > 4 || Math.abs(e.clientY - _selMouseDown.y) > 4);
      _selMouseDown = null;
      if (hasSel && moved) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);

    // ─── Inline messages & confirm modal ──────────────────────────
    function showInlineMsg(targetId, message, type) {
      var el = document.getElementById(targetId);
      if (!el) return;
      var cls = type === 'success' ? 'inline-msg inline-msg-success' : 'inline-msg inline-msg-error';
      el.innerHTML = '<span class="' + cls + '">' + escHtml(String(message)) +
        '<span class="inline-msg-close" onclick="this.parentNode.parentNode.innerHTML=\\'\\'" role="button" aria-label="Dismiss">&times;</span></span>';
    }

    function clearInlineMsg(targetId) {
      var el = document.getElementById(targetId);
      if (el) el.innerHTML = '';
    }

    var _appConfirmCb = null;
    function showConfirm(opts) {
      opts = opts || {};
      document.getElementById('app-confirm-title').textContent = opts.title || 'Confirm';
      document.getElementById('app-confirm-message').textContent = opts.message || '';
      var btn = document.getElementById('app-confirm-btn');
      btn.textContent = opts.confirmLabel || 'Confirm';
      btn.className = 'px-3 py-1.5 text-white text-xs font-medium rounded-lg transition ' +
        (opts.danger ? 'bg-red-600 hover:bg-red-700' : 'bg-cf-orange hover:bg-orange-600');
      _appConfirmCb = opts.onConfirm || null;
      document.getElementById('app-confirm-modal').classList.remove('hidden');
    }

    function closeAppConfirmModal() {
      document.getElementById('app-confirm-modal').classList.add('hidden');
      _appConfirmCb = null;
    }

    function runAppConfirm() {
      var cb = _appConfirmCb;
      closeAppConfirmModal();
      if (cb) cb();
    }
  </script>
</body>
</html>`;
}
