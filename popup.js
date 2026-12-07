// --- INJECTED PAGE FUNCTIONS (executed in active tab via chrome.scripting) ---
function convertUnitsOnPage(direction, mode) {
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'CODE', 'PRE', 'SVG']);

  function shouldSkipElement(el, skipConverted = true) {
    let cur = el;
    while (cur && cur.nodeType === Node.ELEMENT_NODE) {
      if (SKIP_TAGS.has(cur.tagName)) return true;
      if (cur.isContentEditable) return true;
      if (
        skipConverted && (
          cur.classList.contains('unitswap-converted') ||
          cur.classList.contains('unitswap-link') ||
          cur.classList.contains('unitswap-cell')
        )
      ) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  const UNDERLINE = '1.5px dashed #7aa8c2';

  // Restore any previous conversion first
  if (typeof document.getElementById === 'function') {
    const oldTip = document.getElementById('unitswap-hover-tooltip');
    if (oldTip) oldTip.remove();
  }
  if (typeof window !== 'undefined' && window.__unitswapTipHandlers) {
    const h = window.__unitswapTipHandlers;
    document.removeEventListener('mouseover', h.over, true);
    document.removeEventListener('mouseout', h.out, true);
    window.removeEventListener('scroll', h.scroll, true);
    delete window.__unitswapTipHandlers;
  }
  document.querySelectorAll('span.unitswap-converted').forEach(span => {
    if (span.classList.contains('unitswap-ann')) {
      span.remove();
    } else {
      const orig = span.getAttribute('data-orig');
      const txt = document.createTextNode(orig !== null ? orig : span.textContent);
      span.replaceWith(txt);
    }
  });
  document.querySelectorAll('.unitswap-link, .unitswap-cell').forEach(el => {
    const orig = el.getAttribute('data-orig-unit');
    if (orig !== null) el.textContent = orig;
    el.removeAttribute('data-orig-unit');
    el.removeAttribute('data-orig-tip');
    el.classList.remove('unitswap-link', 'unitswap-cell');
    el.style.borderBottom = '';
  });
  document.querySelectorAll('[data-orig-tip]').forEach(el => el.removeAttribute('data-orig-tip'));
  document.body.normalize();

  const parseNum = (s) => parseFloat(String(s).replace(/,/g, '').replace(/−/g, '-'));
  const fmt = (n) => {
    const abs = Math.abs(n);
    const fixed = abs >= 100 ? n.toFixed(1) : (abs >= 1 ? n.toFixed(2) : n.toFixed(3));
    if (Number(fixed) === 0) return '0';
    const [intPart, decPart] = fixed.split('.');
    const intFmt = Number(intPart).toLocaleString('en-US');
    const cleanDec = decPart ? decPart.replace(/0+$/, '') : '';
    return cleanDec ? `${intFmt}.${cleanDec}` : intFmt;
  };

  const RAW_NUM = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
  const NUM = String.raw`(?<![A-Za-z0-9.\-])[-−]?${RAW_NUM}`;
  const NUM2 = String.raw`(?:(?<![A-Za-z0-9.\-])[-−])?${RAW_NUM}`;
  const RANGE_SEP = String.raw`(?:\s*(?:-|–|—)\s*|\s+to\s+)`;
  const RANGE = (unitPat) => new RegExp(`(${NUM})(?:${RANGE_SEP}(${NUM2}))?\\s*${unitPat}`, 'gi');

  const toImperialRules = [
    { re: RANGE(String.raw`(?:°\s?C|degrees?\s+Celsius)\b`),        fn: (v) => v * 9 / 5 + 32,   u: '°F',   hdr: /^(?:°\s?C|C)$/i },
    { re: RANGE(String.raw`MPa\b`),                                  fn: (v) => v * 145.038,      u: 'PSI',  hdr: /^MPa$/i },
    { re: RANGE(String.raw`kPa\b`),                                  fn: (v) => v * 0.145038,     u: 'PSI',  hdr: /^kPa$/i },
    { re: RANGE(String.raw`bar\b`),                                  fn: (v) => v * 14.5038,      u: 'PSI',  hdr: /^bar$/i },
    { re: RANGE(String.raw`(?:mm|millimet(?:er|re)s?)\b`),           fn: (v) => v / 25.4,         u: 'in',   hdr: /^mm$/i },
    { re: RANGE(String.raw`(?:cm|centimet(?:er|re)s?)\b`),           fn: (v) => v / 2.54,         u: 'in',   hdr: /^cm$/i },
    { re: RANGE(String.raw`(?:km\/h|kph)\b`),                        fn: (v) => v * 0.621371,     u: 'mph',  hdr: /^(?:km\/h|kph)$/i },
    { re: RANGE(String.raw`(?:km|kilomet(?:er|re)s?)\b`),            fn: (v) => v * 0.621371,     u: 'mi',   hdr: /^km$/i },
    { re: RANGE(String.raw`(?:met(?:er|re)s?)\b`),                   fn: (v) => v * 3.28084,      u: 'ft',   hdr: /^(?:m|meters?)$/i },
    { re: RANGE(String.raw`(?:kg|kilograms?)\b`),                    fn: (v) => v * 2.20462,      u: 'lb',   hdr: /^kg$/i },
    { re: RANGE(String.raw`(?:grams?)\b`),                           fn: (v) => v * 0.035274,     u: 'oz',   hdr: /^(?:g|grams?)$/i },
    { re: RANGE(String.raw`(?:(?<=\s)L|lit(?:er|re)s?)\b`),           fn: (v) => v * 0.264172,     u: 'gal',  hdr: /^(?:L|liters?)$/i },
    { re: RANGE(String.raw`kW\b`),                                   fn: (v) => v * 1.34102,      u: 'HP',   hdr: /^kW$/i }
  ];

  const toMetricRules = [
    {
      re: new RegExp(`(${NUM})['′]\\s*(${RAW_NUM})["″]`, 'g'),
      custom: (m) => `${fmt((parseNum(m[1]) * 12 + parseNum(m[2])) * 2.54)} cm`
    },
    { re: RANGE(String.raw`(?:°\s?F|degrees?\s+Fahrenheit)\b`),     fn: (v) => (v - 32) * 5 / 9, u: '°C',   hdr: /^(?:°\s?F|F)$/i },
    { re: RANGE(String.raw`(?:psig|psia|psi)\b`),                    fn: (v) => v * 6.89476,      u: 'kPa',  hdr: /^(?:psi|psig|psia)$/i },
    { re: RANGE(String.raw`(?:inch(?:es)?|in)\b`),                   fn: (v) => v * 2.54,         u: 'cm',   hdr: /^(?:in|inches)$/i },
    { re: new RegExp(`(?<!["“])(${NUM})(?:${RANGE_SEP}(${NUM2}))?["″]`, 'gi'), fn: (v) => v * 2.54, u: 'cm' },
    { re: RANGE(String.raw`(?:feet|foot|ft)\b`),                     fn: (v) => v * 0.3048,       u: 'm',    hdr: /^(?:ft|feet)$/i },
    { re: new RegExp(`(?<!['‘])(${NUM})(?:${RANGE_SEP}(${NUM2}))?['′]`, 'gi'), fn: (v) => v * 0.3048, u: 'm' },
    { re: RANGE(String.raw`mph\b`),                                  fn: (v) => v * 1.60934,      u: 'km/h', hdr: /^mph$/i },
    { re: RANGE(String.raw`(?:miles?|mi)\b`),                        fn: (v) => v * 1.60934,      u: 'km',   hdr: /^(?:mi|miles?)$/i },
    { re: RANGE(String.raw`(?:pounds?|lbs?)\b`),                     fn: (v) => v * 0.453592,     u: 'kg',   hdr: /^(?:lb|lbs|pounds?)$/i },
    { re: RANGE(String.raw`(?:ounces?|oz)\b`),                       fn: (v) => v * 28.3495,      u: 'g',    hdr: /^oz$/i },
    { re: RANGE(String.raw`imp(?:erial)?\.?\s+(?:gallons?|gal)\b`),  fn: (v) => v * 4.54609,      u: 'L',    hdr: /^imp\.?\s*(?:gal|gallons?)$/i },
    { re: RANGE(String.raw`(?:U\.?S\.?\s+)?(?:gallons?|gal)\b`),     fn: (v) => v * 3.78541,      u: 'L',    hdr: /^(?:U\.?S\.?\s+)?gal$/i },
    { re: RANGE(String.raw`HP\b`),                                   fn: (v) => v * 0.7457,       u: 'kW',   hdr: /^HP$/i }
  ];

  const rules = direction === 'imperial' ? toImperialRules : toMetricRules;
  const combined = new RegExp(rules.map(r => `(?:${r.re.source})`).join('|'), 'gi');

  function matchRule(str) {
    for (const r of rules) {
      const localRe = new RegExp(`^(?:${r.re.source})$`, r.re.flags.replace('g', ''));
      const m = str.match(localRe);
      if (m) {
        if (r.custom) return { text: r.custom(m), numPart: '', unitPart: '' };
        if (m[2] !== undefined) {
          const numPart = `${fmt(r.fn(parseNum(m[1])))}–${fmt(r.fn(parseNum(m[2])))}`;
          return { text: `${numPart} ${r.u}`, numPart, unitPart: r.u };
        }
        const numPart = fmt(r.fn(parseNum(m[1])));
        return { text: `${numPart} ${r.u}`, numPart, unitPart: r.u };
      }
    }
    return null;
  }

  function parseLeadingUnit(str) {
    const m = str.match(/^(\s*)(degrees?\s+(?:Celsius|Fahrenheit)|(?:U\.?S\.?|imp(?:erial)?\.?)\s+(?:gallons?|gal)|°\s*[CF]|[A-Za-z°]+(?:\/[A-Za-z]+)?|["″'′])([\s\S]*)$/i);
    if (!m) return null;
    if (/[A-Za-z]$/.test(m[2]) && /^[A-Za-z0-9_]/.test(m[3])) return null;
    return { leadingWs: m[1], unitToken: m[2], rest: m[3] };
  }

  function nextSignificantSibling(node) {
    let cur = node.nextSibling;
    let crossedGap = false;
    while (cur) {
      if (cur.nodeType === Node.COMMENT_NODE) {
        crossedGap = true;
        cur = cur.nextSibling;
        continue;
      }
      if (cur.nodeType === Node.TEXT_NODE && !cur.nodeValue.trim()) {
        cur = cur.nextSibling;
        continue;
      }
      if (
        cur.nodeType === Node.ELEMENT_NODE &&
        cur.tagName === 'SPAN' &&
        !shouldSkipElement(cur) &&
        (cur.textContent || '').length > 0 &&
        !(cur.textContent || '').trim() &&
        cur.querySelectorAll('img, svg, input, textarea, select').length === 0
      ) {
        crossedGap = true;
        cur = cur.nextSibling;
        continue;
      }
      break;
    }
    return { node: cur, crossedGap };
  }

  function replaceTrailingNumInNode(textNode, numStr, replacementStr, synthetic) {
    const idx = textNode.nodeValue.lastIndexOf(numStr);
    const before = textNode.nodeValue.slice(0, idx);
    const after = textNode.nodeValue.slice(idx + numStr.length);
    const span = document.createElement('span');
    span.className = 'unitswap-converted';
    span.setAttribute('data-orig', numStr);
    span.setAttribute('data-orig-tip', synthetic);
    span.style.borderBottom = UNDERLINE;
    span.textContent = replacementStr;

    const frag = document.createDocumentFragment();
    if (before) frag.appendChild(document.createTextNode(before));
    frag.appendChild(span);
    if (after) frag.appendChild(document.createTextNode(after));
    textNode.parentNode.replaceChild(frag, textNode);
  }

  let count = 0;

  // PASS 0: Table column header units (e.g., "Evaporator pressure (kPa)" + numeric <td> cells)
  document.querySelectorAll('table').forEach(table => {
    if (shouldSkipElement(table)) return;
    const headerRow = table.querySelector('thead tr') || table.querySelector('tr');
    if (!headerRow) return;
    const ths = Array.from(headerRow.children).filter(el => el.tagName === 'TH' || el.tagName === 'TD');
    const colConverters = new Map();

    ths.forEach((th, colIdx) => {
      if (shouldSkipElement(th)) return;
      const txt = th.textContent || '';
      for (const parenMatch of txt.matchAll(/\(([^()]{1,24})\)/g)) {
        const unitInside = parenMatch[1].trim();
        const rule = rules.find(r => r.hdr && r.hdr.test(unitInside));
        if (!rule) continue;

        colConverters.set(colIdx, { rule, origUnit: unitInside });
        th.setAttribute('data-orig-unit', txt);
        th.setAttribute('data-orig-tip', txt);
        th.classList.add('unitswap-cell');
        th.style.borderBottom = UNDERLINE;
        th.textContent = mode === 'annotate'
          ? txt.replace(parenMatch[0], `(${unitInside} -> ${rule.u})`)
          : txt.replace(parenMatch[0], `(${rule.u})`);
        count++;
        break;
      }
    });

    if (colConverters.size === 0) return;
    const bodyRows = table.querySelectorAll('tbody tr, tr');
    bodyRows.forEach(tr => {
      if (tr === headerRow) return;
      const cells = Array.from(tr.children);
      colConverters.forEach(({ rule, origUnit }, colIdx) => {
        const td = cells[colIdx];
        if (!td || td.tagName !== 'TD' || shouldSkipElement(td)) return;
        const raw = (td.textContent || '').trim();
        const rangeMatch = raw.match(new RegExp(`^(${NUM})(?:${RANGE_SEP}(${NUM2}))?$`));
        if (!rangeMatch) return;
        const conv = rangeMatch[2] !== undefined
          ? `${fmt(rule.fn(parseNum(rangeMatch[1])))}–${fmt(rule.fn(parseNum(rangeMatch[2])))}`
          : fmt(rule.fn(parseNum(rangeMatch[1])));
        td.setAttribute('data-orig-unit', td.textContent);
        td.setAttribute('data-orig-tip', `${raw} ${origUnit}`);
        td.classList.add('unitswap-cell');
        td.style.borderBottom = UNDERLINE;
        td.textContent = mode === 'annotate' ? `${raw} (${conv})` : conv;
        count++;
      });
    });
  });

  // PASS 1: Split number + element/comment/entity-separated unit (handles <a>kPa</a>, <span typeof="mw:Entity">&nbsp;</span>, and Wikipedia <span about="...">lb (544</span> kg))
  const trailingNumRe = new RegExp(`(${NUM}(?:${RANGE_SEP}${NUM2})?)\\s*$`);
  const walkerSplit = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.parentElement || shouldSkipElement(node.parentElement)) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !/\d\s*$/.test(node.nodeValue)) return NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const splitNodes = [];
  let sCur;
  while ((sCur = walkerSplit.nextNode())) splitNodes.push(sCur);

  for (const node of splitNodes) {
    if (!node.parentNode) continue;
    const { node: nextNode, crossedGap } = nextSignificantSibling(node);
    if (!nextNode) continue;

    const numMatch = node.nodeValue.match(trailingNumRe);
    if (!numMatch) continue;

    if (nextNode.nodeType === Node.ELEMENT_NODE) {
      if (!['A', 'ABBR', 'SPAN'].includes(nextNode.tagName) || shouldSkipElement(nextNode)) continue;

      const parsed = parseLeadingUnit(nextNode.textContent || '');
      if (!parsed) continue;
      const { leadingWs, unitToken, rest } = parsed;

      const synthetic = `${numMatch[1]} ${unitToken}`;
      const res = matchRule(synthetic);
      if (!res || !res.unitPart) continue;

      if (mode === 'annotate' && !rest) {
        const ann = document.createElement('span');
        ann.className = 'unitswap-converted unitswap-ann';
        ann.setAttribute('data-orig-tip', synthetic);
        ann.style.borderBottom = UNDERLINE;
        ann.textContent = ` (${res.text})`;
        nextNode.setAttribute('data-orig-tip', synthetic);
        nextNode.after(ann);
      } else if (mode === 'annotate') {
        nextNode.setAttribute('data-orig-unit', nextNode.textContent);
        nextNode.setAttribute('data-orig-tip', synthetic);
        nextNode.classList.add('unitswap-link');
        nextNode.style.borderBottom = UNDERLINE;
        nextNode.textContent = `${leadingWs}${unitToken} (${res.text})${rest}`;
      } else {
        replaceTrailingNumInNode(node, numMatch[1], res.numPart, synthetic);
        nextNode.setAttribute('data-orig-unit', nextNode.textContent);
        nextNode.setAttribute('data-orig-tip', synthetic);
        nextNode.classList.add('unitswap-link');
        nextNode.style.borderBottom = UNDERLINE;
        nextNode.textContent = `${leadingWs}${res.unitPart}${rest}`;
      }
      count++;
    } else if (nextNode.nodeType === Node.TEXT_NODE && crossedGap) {
      const parsed = parseLeadingUnit(nextNode.nodeValue || '');
      if (!parsed) continue;
      const { leadingWs, unitToken, rest } = parsed;
      const synthetic = `${numMatch[1]} ${unitToken}`;
      const res = matchRule(synthetic);
      if (!res || !res.unitPart) continue;

      if (mode === 'annotate') {
        const ann = document.createElement('span');
        ann.className = 'unitswap-converted unitswap-ann';
        ann.setAttribute('data-orig-tip', synthetic);
        ann.style.borderBottom = UNDERLINE;
        ann.textContent = ` (${res.text})`;
        const frag = document.createDocumentFragment();
        frag.appendChild(document.createTextNode(`${leadingWs}${unitToken}`));
        frag.appendChild(ann);
        if (rest) frag.appendChild(document.createTextNode(rest));
        nextNode.parentNode.replaceChild(frag, nextNode);
      } else {
        replaceTrailingNumInNode(node, numMatch[1], res.numPart, synthetic);

        const unitSpan = document.createElement('span');
        unitSpan.className = 'unitswap-converted';
        unitSpan.setAttribute('data-orig', `${leadingWs}${unitToken}`);
        unitSpan.setAttribute('data-orig-tip', synthetic);
        unitSpan.style.borderBottom = UNDERLINE;
        unitSpan.textContent = `${leadingWs}${res.unitPart}`;

        const unitFrag = document.createDocumentFragment();
        unitFrag.appendChild(unitSpan);
        if (rest) unitFrag.appendChild(document.createTextNode(rest));
        nextNode.parentNode.replaceChild(unitFrag, nextNode);
      }
      count++;
    }
  }

  // PASS 1B: Element ending in a number followed by a text node or inline unit element (e.g. <span ...>lb (544</span> + " kg)" OR <span>250</span><span>&nbsp;</span><a>psi</a>)
  document.querySelectorAll('span, a, abbr').forEach(el => {
    if (shouldSkipElement(el, false)) return;
    if (el.classList.contains('unitswap-converted') || el.classList.contains('unitswap-cell')) return;
    const txt = el.textContent || '';
    const numMatch = txt.match(trailingNumRe);
    if (!numMatch) return;

    const { node: nextNode, crossedGap } = nextSignificantSibling(el);
    if (!nextNode) return;

    if (nextNode.nodeType === Node.TEXT_NODE) {
      const parsed = parseLeadingUnit(nextNode.nodeValue || '');
      if (!parsed) return;
      const { leadingWs, unitToken, rest } = parsed;
      const synthetic = `${numMatch[1]} ${unitToken}`;
      const res = matchRule(synthetic);
      if (!res || !res.unitPart) return;

      if (mode === 'annotate') {
        const ann = document.createElement('span');
        ann.className = 'unitswap-converted unitswap-ann';
        ann.setAttribute('data-orig-tip', synthetic);
        ann.style.borderBottom = UNDERLINE;
        ann.textContent = ` (${res.text})`;
        el.setAttribute('data-orig-tip', synthetic);
        const frag = document.createDocumentFragment();
        frag.appendChild(document.createTextNode(`${leadingWs}${unitToken}`));
        frag.appendChild(ann);
        if (rest) frag.appendChild(document.createTextNode(rest));
        nextNode.parentNode.replaceChild(frag, nextNode);
      } else {
        const idx = txt.lastIndexOf(numMatch[1]);
        if (!el.hasAttribute('data-orig-unit')) {
          el.setAttribute('data-orig-unit', txt);
        }
        el.setAttribute('data-orig-tip', synthetic);
        el.classList.add('unitswap-link');
        el.style.borderBottom = UNDERLINE;
        el.textContent = txt.slice(0, idx) + res.numPart;

        const origUnitChunk = `${leadingWs}${unitToken}`;
        const span = document.createElement('span');
        span.className = 'unitswap-converted';
        span.setAttribute('data-orig', origUnitChunk);
        span.setAttribute('data-orig-tip', synthetic);
        span.style.borderBottom = UNDERLINE;
        span.textContent = `${leadingWs || (crossedGap ? '' : ' ')}${res.unitPart}`;

        const frag = document.createDocumentFragment();
        frag.appendChild(span);
        if (rest) frag.appendChild(document.createTextNode(rest));
        nextNode.parentNode.replaceChild(frag, nextNode);
      }
      count++;
    } else if (nextNode.nodeType === Node.ELEMENT_NODE) {
      if (!['A', 'ABBR', 'SPAN'].includes(nextNode.tagName) || shouldSkipElement(nextNode)) return;
      const parsed = parseLeadingUnit(nextNode.textContent || '');
      if (!parsed) return;
      const { leadingWs, unitToken, rest } = parsed;
      const synthetic = `${numMatch[1]} ${unitToken}`;
      const res = matchRule(synthetic);
      if (!res || !res.unitPart) return;

      if (mode === 'annotate' && !rest) {
        const ann = document.createElement('span');
        ann.className = 'unitswap-converted unitswap-ann';
        ann.setAttribute('data-orig-tip', synthetic);
        ann.style.borderBottom = UNDERLINE;
        ann.textContent = ` (${res.text})`;
        el.setAttribute('data-orig-tip', synthetic);
        nextNode.setAttribute('data-orig-tip', synthetic);
        nextNode.after(ann);
      } else if (mode === 'annotate') {
        nextNode.setAttribute('data-orig-unit', nextNode.textContent);
        nextNode.setAttribute('data-orig-tip', synthetic);
        nextNode.classList.add('unitswap-link');
        nextNode.style.borderBottom = UNDERLINE;
        nextNode.textContent = `${leadingWs}${unitToken} (${res.text})${rest}`;
      } else {
        if (el.children.length === 0) {
          const idx = txt.lastIndexOf(numMatch[1]);
          if (!el.hasAttribute('data-orig-unit')) {
            el.setAttribute('data-orig-unit', txt);
          }
          el.setAttribute('data-orig-tip', synthetic);
          el.classList.add('unitswap-link');
          el.style.borderBottom = UNDERLINE;
          el.textContent = txt.slice(0, idx) + res.numPart;
        } else {
          const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
            acceptNode(n) {
              if (!n.parentElement || shouldSkipElement(n.parentElement)) return NodeFilter.FILTER_REJECT;
              if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_SKIP;
              return NodeFilter.FILTER_ACCEPT;
            }
          });
          let lastTxt = null;
          let tn;
          while ((tn = tw.nextNode())) lastTxt = tn;
          if (!lastTxt || !trailingNumRe.test(lastTxt.nodeValue)) return;
          replaceTrailingNumInNode(lastTxt, numMatch[1], res.numPart, synthetic);
        }

        nextNode.setAttribute('data-orig-unit', nextNode.textContent);
        nextNode.setAttribute('data-orig-tip', synthetic);
        nextNode.classList.add('unitswap-link');
        nextNode.style.borderBottom = UNDERLINE;
        nextNode.textContent = `${leadingWs}${res.unitPart}${rest}`;
      }
      count++;
    }
  });

  // PASS 2: Standard inline text nodes
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.parentElement || shouldSkipElement(node.parentElement)) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !/\d/.test(node.nodeValue)) return NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodes = [];
  let cur;
  while ((cur = walker.nextNode())) nodes.push(cur);

  for (const node of nodes) {
    const text = node.nodeValue;
    combined.lastIndex = 0;
    if (!combined.test(text)) continue;
    combined.lastIndex = 0;

    const frag = document.createDocumentFragment();
    let lastIdx = 0;
    let match;
    while ((match = combined.exec(text)) !== null) {
      if (match.index > lastIdx) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
      }
      const orig = match[0];
      const res = matchRule(orig);
      const converted = res ? res.text : orig;

      const span = document.createElement('span');
      span.className = 'unitswap-converted';
      span.setAttribute('data-orig', orig);
      span.setAttribute('data-orig-tip', orig);
      span.style.borderBottom = UNDERLINE;
      span.textContent = mode === 'annotate' ? `${orig} (${converted})` : converted;
      frag.appendChild(span);
      count++;
      lastIdx = combined.lastIndex;
    }
    if (lastIdx < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIdx)));
    }
    node.parentNode.replaceChild(frag, node);
  }

  // Hover tooltip popup showing original value
  if (count > 0 && typeof window !== 'undefined' && typeof document.addEventListener === 'function') {
    const tip = document.createElement('div');
    tip.id = 'unitswap-hover-tooltip';
    tip.style.cssText = [
      'position:fixed',
      'z-index:2147483647',
      'pointer-events:none',
      'opacity:0',
      'transition:opacity 0.12s ease',
      'background:#faecd3',
      'color:#2f3b4d',
      'border:1.5px solid #96b9b2',
      'border-radius:7px',
      'padding:4px 9px',
      'font:500 12px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      'box-shadow:0 4px 12px rgba(47,59,77,0.2)',
      'white-space:nowrap'
    ].join(';');

    const tipLabel = document.createElement('span');
    tipLabel.style.cssText = 'color:#6e7e99;font-weight:600;margin-right:4px;';
    tipLabel.textContent = 'Original:';
    const tipVal = document.createElement('span');
    tipVal.style.cssText = 'color:#2f3b4d;font-weight:700;';
    tip.appendChild(tipLabel);
    tip.appendChild(tipVal);
    document.body.appendChild(tip);

    let activeTarget = null;
    const onOver = (e) => {
      const target = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-orig-tip]') : null;
      if (!target) return;
      activeTarget = target;
      tipVal.textContent = target.getAttribute('data-orig-tip') || '';
      const rect = target.getBoundingClientRect();
      const tipW = tip.offsetWidth || 120;
      const tipH = tip.offsetHeight || 26;
      const left = Math.max(8, Math.min(window.innerWidth - tipW - 8, rect.left + rect.width / 2 - tipW / 2));
      const top = rect.top - tipH - 7 >= 8 ? rect.top - tipH - 7 : rect.bottom + 7;
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
      tip.style.opacity = '1';
    };
    const onOut = (e) => {
      if (!activeTarget) return;
      const next = e.relatedTarget && typeof e.relatedTarget.closest === 'function' ? e.relatedTarget.closest('[data-orig-tip]') : null;
      if (next === activeTarget) return;
      activeTarget = null;
      tip.style.opacity = '0';
    };
    const onScroll = () => {
      activeTarget = null;
      tip.style.opacity = '0';
    };

    document.addEventListener('mouseover', onOver, true);
    document.addEventListener('mouseout', onOut, true);
    window.addEventListener('scroll', onScroll, true);
    window.__unitswapTipHandlers = { over: onOver, out: onOut, scroll: onScroll };
  }

  return count;
}

function restoreUnitsOnPage() {
  let n = 0;
  if (typeof document.getElementById === 'function') {
    const tip = document.getElementById('unitswap-hover-tooltip');
    if (tip) tip.remove();
  }
  if (typeof window !== 'undefined' && window.__unitswapTipHandlers) {
    const h = window.__unitswapTipHandlers;
    document.removeEventListener('mouseover', h.over, true);
    document.removeEventListener('mouseout', h.out, true);
    window.removeEventListener('scroll', h.scroll, true);
    delete window.__unitswapTipHandlers;
  }
  document.querySelectorAll('span.unitswap-converted').forEach(span => {
    if (span.classList.contains('unitswap-ann')) {
      span.remove();
    } else {
      const orig = span.getAttribute('data-orig');
      const txt = document.createTextNode(orig !== null ? orig : span.textContent);
      span.replaceWith(txt);
    }
    n++;
  });
  document.querySelectorAll('.unitswap-link, .unitswap-cell').forEach(el => {
    const orig = el.getAttribute('data-orig-unit');
    if (orig !== null) el.textContent = orig;
    el.removeAttribute('data-orig-unit');
    el.removeAttribute('data-orig-tip');
    el.classList.remove('unitswap-link', 'unitswap-cell');
    el.style.borderBottom = '';
    n++;
  });
  document.querySelectorAll('[data-orig-tip]').forEach(el => el.removeAttribute('data-orig-tip'));
  document.body.normalize();
  return n;
}

// --- POPUP PAGE CONTROLS ---
const pageStatus = document.getElementById('pageStatus');

document.getElementById('btnConvert').addEventListener('click', async () => {
  const dir = document.getElementById('pageDir').value;
  const mode = document.getElementById('pageMode').value;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: convertUnitsOnPage,
      args: [dir, mode]
    });
    pageStatus.textContent = result > 0
      ? `Converted ${result} unit${result === 1 ? '' : 's'} on page`
      : 'No matching units found on this page';
  } catch (e) {
    pageStatus.textContent = 'Cannot run on Chrome system pages';
  }
});

document.getElementById('btnRestore').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: restoreUnitsOnPage
    });
    pageStatus.textContent = result > 0 ? `Restored ${result} original unit(s)` : 'Page already in original state';
  } catch (e) {
    pageStatus.textContent = 'Cannot run on Chrome system pages';
  }
});

// --- QUICK CONVERTER TOOLBAR ---
const CATEGORIES = {
  temp: {
    units: { C: '°C', F: '°F', K: 'K' },
    toBase: { C: v => v, F: v => (v - 32) * 5 / 9, K: v => v - 273.15 },
    fromBase: { C: v => v, F: v => v * 9 / 5 + 32, K: v => v + 273.15 }
  },
  pressure: {
    units: { psi: 'PSI', kpa: 'kPa', bar: 'bar', inwc: 'inWC' },
    toBase: { psi: v => v * 6.89476, kpa: v => v, bar: v => v * 100, inwc: v => v * 0.249089 },
    fromBase: { psi: v => v / 6.89476, kpa: v => v, bar: v => v / 100, inwc: v => v / 0.249089 }
  },
  length: {
    units: { mm: 'mm', cm: 'cm', m: 'm', km: 'km', in: 'in', ft: 'ft', mi: 'mi' },
    toBase: { mm: v => v / 1000, cm: v => v / 100, m: v => v, km: v => v * 1000, in: v => v * 0.0254, ft: v => v * 0.3048, mi: v => v * 1609.34 },
    fromBase: { mm: v => v * 1000, cm: v => v * 100, m: v => v, km: v => v / 1000, in: v => v / 0.0254, ft: v => v / 0.3048, mi: v => v / 1609.34 }
  },
  mass: {
    units: { g: 'g', kg: 'kg', oz: 'oz', lb: 'lb' },
    toBase: { g: v => v / 1000, kg: v => v, oz: v => v * 0.0283495, lb: v => v * 0.453592 },
    fromBase: { g: v => v * 1000, kg: v => v, oz: v => v / 0.0283495, lb: v => v / 0.453592 }
  },
  volume: {
    units: { mL: 'mL', L: 'L', gal: 'gal (US)', cfm: 'ft³' },
    toBase: { mL: v => v / 1000, L: v => v, gal: v => v * 3.78541, cfm: v => v * 28.3168 },
    fromBase: { mL: v => v * 1000, L: v => v, gal: v => v / 3.78541, cfm: v => v / 28.3168 }
  },
  power: {
    units: { W: 'W', kW: 'kW', HP: 'HP', btuh: 'BTU/hr' },
    toBase: { W: v => v, kW: v => v * 1000, HP: v => v * 745.7, btuh: v => v * 0.293071 },
    fromBase: { W: v => v, kW: v => v / 1000, HP: v => v / 745.7, btuh: v => v / 0.293071 }
  },
  speed: {
    units: { kph: 'km/h', mph: 'mph', ms: 'm/s', fpm: 'ft/min' },
    toBase: { kph: v => v / 3.6, mph: v => v * 0.44704, ms: v => v, fpm: v => v * 0.00508 },
    fromBase: { kph: v => v * 3.6, mph: v => v / 0.44704, ms: v => v, fpm: v => v / 0.00508 }
  }
};

const catSelect = document.getElementById('catSelect');
const unitA = document.getElementById('unitA');
const unitB = document.getElementById('unitB');
const valA = document.getElementById('valA');
const valB = document.getElementById('valB');

function populateUnits() {
  const cat = CATEGORIES[catSelect.value];
  const keys = Object.keys(cat.units);
  unitA.innerHTML = keys.map(k => `<option value="${k}">${cat.units[k]}</option>`).join('');
  unitB.innerHTML = keys.map(k => `<option value="${k}">${cat.units[k]}</option>`).join('');
  if (keys.length > 1) unitB.selectedIndex = 1;
  convertAtoB();
}

function convertAtoB() {
  const v = parseFloat(valA.value);
  if (isNaN(v)) { valB.value = ''; return; }
  const cat = CATEGORIES[catSelect.value];
  const base = cat.toBase[unitA.value](v);
  const res = cat.fromBase[unitB.value](base);
  valB.value = Number(res.toFixed(4)).toString();
}

function convertBtoA() {
  const v = parseFloat(valB.value);
  if (isNaN(v)) { valA.value = ''; return; }
  const cat = CATEGORIES[catSelect.value];
  const base = cat.toBase[unitB.value](v);
  const res = cat.fromBase[unitA.value](base);
  valA.value = Number(res.toFixed(4)).toString();
}

catSelect.addEventListener('change', populateUnits);
unitA.addEventListener('change', convertAtoB);
unitB.addEventListener('change', convertAtoB);
valA.addEventListener('input', convertAtoB);
valB.addEventListener('input', convertBtoA);
document.getElementById('btnSwap').addEventListener('click', () => {
  const tmp = unitA.value;
  unitA.value = unitB.value;
  unitB.value = tmp;
  convertAtoB();
});

populateUnits();
