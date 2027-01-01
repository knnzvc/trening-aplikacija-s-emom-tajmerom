'use strict';
/* Pravi .xlsx bez biblioteka i bez interneta: nekoliko XML fajlova u ZIP-u bez kompresije. */
const XLSX = (() => {
  const enc = new TextEncoder();
  const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = n => { let s = ''; for (; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };

  function zip(files) {
    const parts = [], dir = []; let pos = 0;
    const rec = (len, f) => { const b = new Uint8Array(len); f(new DataView(b.buffer)); return b; };
    for (const [name, text] of files) {
      const n = enc.encode(name), d = typeof text === 'string' ? enc.encode(text) : text, c = crc(d), at = pos;
      const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, n.length, true); };
      const h = rec(30, v => { v.setUint32(0, 0x04034b50, true); common(v, 4); });
      parts.push(h, n, d); pos += 30 + n.length + d.length;
      dir.push(rec(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, at, true); }), n);
    }
    const size = dir.reduce((s, b) => s + b.length, 0);
    const end = rec(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, pos, true); });
    const all = [...parts, ...dir, end], out = new Uint8Array(pos + size + 22);
    let o = 0; for (const b of all) { out.set(b, o); o += b.length; }
    return out;
  }

  const font = (sz, b, c) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/><color rgb="FF${c}"/><name val="Arial"/><family val="2"/></font>`;
  const fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const side = ['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color rgb="FFB5BABE"/></${s}>`).join('');
  const xf = (f, fl, b, nf, h) => `<xf numFmtId="${nf}" fontId="${f}" fillId="${fl}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="center"${/^(left|center)$/.test(h) && b ? ' wrapText="1"' : ''}/></xf>`;
  /* Redoslijed stilova, koristi se kao broj u ćeliji */
  const ST = { none: 0, title: 1, sub: 2, head: 3, headL: 4, headW: 5, text: 6, num: 7, numW: 8, money: 9, sumL: 10, sum: 11, sumM: 12, rate: 13, date: 14, wrap: 15 };
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="165" formatCode="dd\\.mm\\.yyyy\\."/><numFmt numFmtId="164" formatCode="0.0#"/></numFmts><fonts count="5">${font(11, 0, '1B1D1F')}${font(16, 1, '1B1D1F')}${font(11, 1, 'FFFFFF')}${font(11, 1, '1B1D1F')}${font(11, 0, '5C6268')}</fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('10202e')}${fill('E9F1F8')}${fill('ccd5dd')}${fill('33485c')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${side}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="16">${[
    xf(0, 0, 0, 0, 'general'), xf(1, 0, 0, 0, 'left'), xf(4, 0, 0, 0, 'left'), xf(2, 2, 1, 0, 'center'), xf(2, 2, 1, 0, 'left'), xf(2, 5, 1, 0, 'center'),
    xf(0, 0, 1, 0, 'left'), xf(0, 0, 1, 0, 'center'), xf(0, 3, 1, 0, 'center'), xf(0, 0, 1, 4, 'right'), xf(3, 4, 1, 0, 'left'), xf(3, 4, 1, 0, 'center'), xf(3, 4, 1, 4, 'right'), xf(0, 0, 1, 164, 'right'), xf(0, 0, 1, 165, 'center'), xf(0, 0, 1, 0, 'left')].join('')}</cellXfs></styleSheet>`;

  /* listovi: [{rows, name, cols:[širine], freeze:'D5', portrait}]; ćelija u rows = {v, s, f} (vrijednost, stil, formula); tekst se prelama, a visina reda se računa ovdje.
     Kolone su uske da tabela stane na telefon, a zaključana je samo kolona s imenom (najviše pola ekrana). */
  const redova = (t, sir) => String(t).split('\n').reduce((n, pas) => { let l = 1, w = 0; for (const r of pas.split(' ')) { if (w && w + 1 + r.length > sir) { l++; w = 0; } l += Math.max(0, Math.ceil(r.length / sir) - 1); w = r.length > sir ? r.length % sir : w ? w + 1 + r.length : r.length; } return n + l; }, 0);
  const visina = (r, cols) => 18 * Math.max(1, ...r.map((c, i) => c && c.s > 2 && typeof c.v === 'string' && !c.f ? redova(c.v, Math.max(3, Math.floor((cols[i] - 1) * (c.s < 6 ? 0.95 : 1.05)))) : 1));
  function build(listovi) {
    const pot = self.potpisZaExcel ? self.potpisZaExcel() : null; // potpis ispod svake tabele (listovi.js)
    const cell = (c, r, i) => {
      if (!c) return '';
      const ref = col(i + 1) + (r + 1), a = `<c r="${ref}" s="${c.s || 0}"`;
      if (c.f) return `${a}><f>${esc(c.f)}</f><v>${c.v}</v></c>`;
      if (typeof c.v === 'number') return `${a}><v>${c.v}</v></c>`;
      return c.v == null || c.v === '' ? a + '/>' : `${a} t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;
    };
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const sheet = ({ rows, ...opt }) => {
      const m = /([A-Z]+)(\d+)/.exec(opt.freeze), xs = [...m[1]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
      const pane = `${xs ? `xSplit="${xs}" ` : ''}ySplit="${m[2] - 1}" topLeftCell="${opt.freeze}" activePane="${xs ? 'bottomRight' : 'bottomLeft'}" state="frozen"`;
      return `${X}<worksheet xmlns="${M}" xmlns:r="${R}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ${pane}/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/><cols>${opt.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}"${visina(r, opt.cols) > 18 ? ` ht="${Math.min(409, visina(r, opt.cols))}" customHeight="1"` : ''}>${r.map((c, j) => cell(c, i, j)).join('')}</row>`).join('')}</sheetData><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="${opt.portrait ? 'portrait' : 'landscape'}" fitToWidth="1" fitToHeight="0"/>${pot ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;
    };
    /* Širok 4 cm, u prvoj koloni, jedan red ispod tabele */
    const crtez = red => { const a = 1440000, b = Math.round(a * pot.h / pot.w), D = 'http://schemas.openxmlformats.org/drawingml/2006/'; return `${X}<xdr:wsDr xmlns:xdr="${D}spreadsheetDrawing" xmlns:a="${D}main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>60000</xdr:colOff><xdr:row>${red + 1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${a}" cy="${b}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Potpis"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${R}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${a}" cy="${b}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`; };
    return zip([
      ['[Content_Types].xml', `${X}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${pot ? '<Default Extension="png" ContentType="image/png"/>' : ''}<Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/>${listovi.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}${pot ? listovi.map((_, i) => `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join('') : ''}<Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/></Types>`],
      ['_rels/.rels', `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${listovi.map((l, i) => `<sheet name="${esc(l.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${P}relationships">${listovi.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${listovi.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', styles], ...listovi.map((l, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(l)]),
      ...(pot ? [['xl/media/potpis.png', pot.b], ...listovi.flatMap((l, i) => [[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/drawing" Target="../drawings/drawing${i + 1}.xml"/></Relationships>`],
        [`xl/drawings/_rels/drawing${i + 1}.xml.rels`, `${X}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/image" Target="../media/potpis.png"/></Relationships>`], [`xl/drawings/drawing${i + 1}.xml`, crtez(l.rows.length)]])] : [])]);
  }
  return { build, col, ST };
})();
