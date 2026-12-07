renderNav('solid.html');

// very small syntax highlighter for TypeScript snippets
function highlight(code) {
  const tokens = /(\/\/.*$|\/\*[\s\S]*?\*\/)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)|\b(export|class|interface|implements|extends|abstract|readonly|private|protected|public|constructor|return|if|new|const|let|for|of|throw|get|this|type|import|from|function|try|catch|super)\b|\b([A-Z][A-Za-z0-9]+)\b/gm;
  let out = '', last = 0, m;
  while ((m = tokens.exec(code))) {
    out += esc(code.slice(last, m.index));
    const cls = m[1] ? 'cm' : m[2] ? 'st' : m[3] ? 'kw' : 'ty';
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = tokens.lastIndex;
  }
  return out + esc(code.slice(last));
}

(async () => {
  // solid.html?only=srp shows a single principle (handy for screenshots)
  const only = new URLSearchParams(location.search).get('only');
  const demos = (await api('/api/solid')).filter((d) => !only || d.key === only);
  document.getElementById('when').textContent = new Date().toLocaleString();
  document.getElementById('jump').innerHTML = demos.map((d) => `<a href="#${d.key}"><b>${d.letter}</b>${esc(d.title)}</a>`).join('');
  document.getElementById('principles').innerHTML = demos.map((d) => `
    <section class="principle" id="${d.key}">
      <div class="head">
        <div class="letter">${d.letter}</div>
        <div><h2>${esc(d.title)}</h2><div class="def">“${esc(d.definition)}”</div></div>
      </div>
      <div class="how"><b>How ShopEase applies it:</b> ${esc(d.howApplied)}</div>
      <div class="files">Files ${d.files.map((f) => `<code>${esc(f)}</code>`).join(' ')}</div>
      <div class="cols">
        <div><h4>Source code</h4><pre class="code">${highlight(d.code)}</pre></div>
        <div><h4>Output (executed live)</h4><pre class="out">${esc(d.output.join('\n'))}</pre></div>
      </div>
    </section>`).join('');
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
})();
