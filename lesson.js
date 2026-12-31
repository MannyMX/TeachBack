'use strict';
const el = id => document.getElementById(id);
const lang = () => el('lang').value;
let dismiss;
function statusText(text) {
  clearTimeout(dismiss);
  el('status').textContent = text;
  if (text && !state.busy) dismiss = setTimeout(() => statusText(''), 6500);
}
const state = { turns: [], record: [], report: '', busy: false, tests: 0, recentTests: [] };
let config, recorder, timer;
const contour = document.querySelector('.contours use');
for (let i = 1; i < 20; i++) {
  const line = contour.cloneNode();
  line.setAttribute('transform', 'translate(0 ' + (i * 7) + ') rotate(' + (-i * 0.6) + ' 400 120)');
  contour.parentNode.append(line);
}

// All icons are local so the classroom can load without a CDN.
const icons = {
  chart:'M3 3v18h18M8 16v-3m5 3V8m5 8V4',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  edit:'M14 5l5 5M4 16l13-13 4 4-13 13-5 1z',
  panels:'M3 5h18v14H3z M3 9h18M10 9v10',
  library:'M4 4v16M8 4v16M12 6v14M16 4l4 15',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3c-1.4 1-2 1.3-2 2.7M12 17h.01',
  expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
  collapse:'M9 3v6H3M15 3v6h6M21 15h-6v6M3 15h6v6',
  github:'M9 22v-3c-4 1.5-4-2-6-2.5M15 22v-3.8c0-1-.2-1.6-.7-2 3.1-.4 6.7-1.5 6.7-7 0-1.5-.5-2.8-1.5-3.7.1-.7.3-2-.2-3.5-1.1 0-2.6.5-4 1.6a12 12 0 0 0-6.6 0C7.3 2.5 5.8 2 4.7 2c-.5 1.5-.3 2.8-.2 3.5C3.5 6.4 3 7.7 3 9.2c0 5.5 3.6 6.6 6.7 7-.5.4-.7 1-.7 2V22',
  sliders:'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h5',
  reset:'M3 4v6h6M3.5 9a9 9 0 1 1 .4 7',
  book:'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14',
  shuffle:'M3 6h2c7 0 7 12 14 12h2M18 15l3 3-3 3M3 18h2q2 0 5-4M14 9q2-3 5-3h2M18 3l3 3-3 3',
  languages:'M2 5h12M8 2v3M12 5Q10 13 3 16M5 8q1 4 6 6M12 21l5-12 5 12M14 17h6',
  down:'m6 9 6 6 6-6', right:'m9 6 6 6-6 6', back:'M20 12H4m7-7-7 7 7 7',
  upload:'M12 16V3M6 9l6-6 6 6M4 15v5h16v-5',
  download:'M12 3v12M6 9l6 6 6-6M4 16v5h16v-5',
  timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4M12 14l3-4M18 8l2-2',
  message:'M21 14a4 4 0 0 1-4 4H9l-6 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4zM8 9h8M8 13h5',
  flask:'M8 3h8M10 3v6l-6 10q-1 2 1.5 2h13q2.5 0 1.5-2L14 9V3M7 14h10',
  checklist:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 14l2 2 4-5',
  scan:'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M3 12h18',
  mic:'M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0zM5 11a7 7 0 1 0 14 0M12 18v4',
  play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
  plus:'M5 12h14M12 5v14', focus:'M14 4h6v6M20 4l-7 7M4 14v6h6M4 20l7-7',
  arrow:'M4 12h16M13 5l7 7-7 7', send:'M3 3l19 9L3 21l3-9zM6 12h16',
  wave:'M2 10v4M6 6v12M10 2v20M14 7v10M18 5v14M22 10v4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6', x:'M6 6l12 12M6 18 18 6',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  bot:'M4 7h16v12H4zM12 7V3M9 12v2M15 12v2M2 12v3M22 12v3',
  sparkle:'M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7zM20 2v4M18 4h4M4 18v4M2 20h4'
};
function drawIcon(node, name) {
  node.setAttribute('aria-hidden','true');
  node.innerHTML = `<svg viewBox="0 0 24 24" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(node => drawIcon(node, node.dataset.icon));
function withIcon(target, name) {
  const icon = document.createElement('i');
  drawIcon(icon, name);
  target.prepend(icon);
}

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem('teachback.' + key);
    localStorage.setItem('teachback.' + key, value);
  } catch {
    if (value !== undefined) statusText('Preferences will last until this page is closed.');
  }
}
function setTheme(mode) {
  const light = mode === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]').content = light ? '#f2f6fc' : '#0b1220';
  const control = el('theme');
  control.title = light ? 'Switch to dark mode' : 'Switch to light mode';
  control.setAttribute('aria-label',control.title);
  drawIcon(control.querySelector('i'),light ? 'moon' : 'sun');
}
setTheme(preference('theme'));
el('theme').onclick = () => {
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  preference('theme',document.documentElement.dataset.theme);
};
let student;
function setStudent(value) {
  student = value.trim().slice(0,24) || 'Kabir';
  document.querySelectorAll('[data-student]').forEach(node => node.textContent = student);
  document.querySelector('.classroom').setAttribute('aria-label','Conversation with ' + student);
  el('question').placeholder = 'Give ' + student + ' a new example to solve';
  el('answer').placeholder = 'Explain it to ' + student + ' in your own words…';
  el('send').title = 'Teach ' + student + ' (Ctrl + Enter)';
  el('rename').title = 'Rename student · ' + student;
  if (el('exam').hidden) el('test').querySelector('span').textContent = 'Test ' + student;
}
setStudent(preference('student') || 'Kabir');
el('rename').onclick = () => {
  el('studentName').value = student;
  el('studentDialog').showModal();
  el('studentName').select();
};
el('restoreName').onclick = () => { el('studentName').value = 'Kabir'; };
el('studentForm').onsubmit = event => {
  event.preventDefault();
  setStudent(el('studentName').value);
  preference('student',student);
  el('studentDialog').close();
};

function options(select, skip, preferred) {
  select.replaceChildren();
  for (const [name, [, label]] of Object.entries(config.languages)) {
    if (name === skip || (select.id !== 'lang' && name === 'Hinglish')) continue;
    select.add(new Option(label === name ? name : label + ' · ' + name, name));
  }
  if ([...select.options].some(o => o.value === preferred)) select.value = preferred;
}

// A deployment replaces the in-memory session. Renew only an explicit
// pre-processing rejection so an accepted lesson is never submitted twice.
let renewal;
async function recoverSession(expired) {
  if (config.session !== expired) return;
  if (!renewal) {
    renewal = fetch('/config', {cache:'no-store'}).then(async response => {
      if (!response.ok) throw Error('Could not reconnect. Your lesson is still here. Try again.');
      const {session} = await response.json();
      if (!session) throw Error('Could not restore your session. Please retry.');
      config.session = session;
    }).finally(() => { renewal = null; });
  }
  await renewal;
}

async function request(path, args, file, language, renewed = false) {
  if (file && file.size > (config?.uploadMB || 5) * 1000000)
    throw Error(`Upload too large. Choose a shorter recording or a file up to ${config?.uploadMB || 5} MB.`);
  const init = file ? {headers: {'X-Language': language}, body: file} :
    {headers: {'Content-Type':'application/json'}, body:JSON.stringify({language:lang(), ...args})};
  if (config?.session) init.headers['X-TeachBack-Session'] = config.session;
  const r = await fetch('/'+path, {method:'POST', ...init});
  let data;
  try { data = await r.json(); }
  catch { throw Error('Server unavailable. Wait a moment and try again.'); }
  if (!renewed && config?.session && r.status === 403 && data.error?.startsWith('Demo session expired.')) {
    await recoverSession(init.headers['X-TeachBack-Session']);
    return request(path,args,file,language,true);
  }
  if (!r.ok) throw Object.assign(Error(data.error || 'Please retry.'), {status:r.status});
  return data;
}

function lock(locked) {
  document.querySelectorAll('button, textarea, select, input').forEach(x => x.disabled = locked);
  if (!config) el('go').disabled = el('quick').disabled = true;
}
async function run(label, action) {
  if (state.busy) return;
  state.busy = true;
  lock(true);
  statusText(label);
  el('status').classList.add('busy');
  let message;
  try {
    message = await action();
  } catch (e) {
    message = e.message;
  } finally {
    state.busy = false;
    lock(false);
    el('status').classList.remove('busy');
    statusText(message || '');
  }
}

function button(container, title, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = title;
  b.onclick = fn;
  container.append(b);
  return b;
}

const topics = {
  'Subjects': ['Data Structures and Algorithms (DSA)', 'Operating Systems', 'Machine Learning', 'Physics'],
  'Data Structures and Algorithms': ['Arrays', 'Graphs', 'Trees', 'Linked Lists'],
  'Computer Science': ['Binary Search', 'Mealy vs Moore Machines', 'Time Complexity', 'Sequence Detectors', 'Recursion', 'Database Indexing'],
  'Math & Machine Learning': ['Gradient Descent', 'Conditional Probability', 'Linear Regression', 'Matrix Multiplication'],
  'Computer Science · Machine Learning': ['Neural Networks', 'Artificial Neural Networks (ANN)', 'Feedforward Neural Networks', 'Convolutional Neural Networks (CNN)', 'Recurrent Neural Networks (RNN)', 'Backpropagation'],
  'Science': ['Ohm’s Law', 'Conservation of Energy', 'Photosynthesis', 'DNA Replication'],
  'Everyday Concepts': ['Compound Interest', 'Supply and Demand', 'GPS Navigation', 'Atmospheric Light Scattering'],
  'Humanities & Creative Skills': ['The French Revolution', 'Metaphors', 'Color Theory', 'Argument Structure'],
  'Language & Communication': ['Subject-Verb Agreement', 'Presentation Skills', 'Active Listening']
};
function showNotes(open) {
  closeMatches();
  const started = state.turns.length > 0;
  el('setup').hidden = open;
  el('notesPane').hidden = !open;
  el('notesBack').hidden = !open;
  el('actions').hidden = open || started;
  el('returnPath').hidden = open || !started || !selectedTopic;
  el('reset').hidden = open || !started || !!selectedTopic;
  for (const [id, active] of [['setupTab',!open],['notesTab',open]]) {
    el(id).classList.toggle('active', active);
    el(id).setAttribute('aria-pressed', String(active));
  }
  document.querySelector('.side-scroll').scrollTop = 0;
}
function counts() {
  const notes = el('notes').value.trim();
  document.querySelector('.note-dot').hidden = !notes;
  el('notesCount').textContent = el('notes').value.length + ' / 6000';
  el('charCount').textContent = el('answer').value.length + ' / 1500';
  el('dropTitle').textContent = notes ? 'Review your notes' : 'Add your notes';
  el('dropHint').textContent = notes ? notes.length + ' characters attached' : 'Drop a file, paste text or dictate';
}
el('notes').oninput = el('answer').oninput = counts;
el('setupTab').onclick = el('notesBack').onclick = () => showNotes(false);
el('notesTab').onclick = el('drop').onclick = () => showNotes(true);
el('drop').ondragover = e => {
  e.preventDefault();
  if (!state.busy) el('drop').classList.add('dragging');
};
el('drop').ondragleave = () => el('drop').classList.remove('dragging');
el('drop').ondrop = e => {
  e.preventDefault();
  el('drop').classList.remove('dragging');
  if (state.busy) return;
  const files = e.dataTransfer.files;
  if (files.length !== 1 || files[0].size > (config?.uploadMB || 5) * 1000000 || !/\.(pdf|png|jpe?g)$/i.test(files[0].name)) {
    return statusText(`Drop one PDF, PNG or JPEG up to ${config?.uploadMB || 5} MB.`);
  }
  el('file').files = files;
  showNotes(true);
  el('read').focus();
  statusText('Choose the notes language, then select Read file.');
};
el('defaults').onclick = () => {
  if ((el('notes').value || el('file').files.length) && !confirm('Reset lesson setup and clear your notes?')) return;
  el('start').reset();
  if (config) {
    el('lang').value = 'Hinglish';
    el('docLang').value = 'English';
  }
  el('notes').value = el('file').value = '';
  counts();
  showNotes(false);
  statusText('');
};

function chooseTopic(topic) {
  if (el('library').open) el('library').close();
  if (el('discoverDialog').open) el('discoverDialog').close();
  showNotes(false);
  el('topic').value = topic;
  el('topic').focus();
}
function searchTopics() {
  const query = el('search').value.trim().toLowerCase();
  showSaved(query);
  const results = el('results');
  results.replaceChildren();
  for (const [category, list] of Object.entries(topics)) {
    const matches = list.filter(t => (category + ' ' + t).toLowerCase().includes(query));
    if (!matches.length) continue;
    const title = document.createElement('h3');
    title.textContent = category;
    results.append(title);
    matches.forEach(topic => button(results, topic, () => chooseTopic(topic)));
  }
  if (!results.childElementCount) {
    results.textContent = 'No matches. You can type any topic in Lesson setup.';
  }
}
el('search').oninput = searchTopics;
el('topics').onclick = () => {
  el('search').value = '';
  searchTopics();
  el('library').showModal();
  el('search').focus();
};
el('help').onclick = () => el('guide').showModal();
document.querySelectorAll('dialog .close').forEach(b => b.onclick = () => b.closest('dialog').close());
for (const topic of ['Data Structures and Algorithms (DSA)','Gradient Descent','Photosynthesis']) {
  button(el('suggestions'), topic.endsWith('(DSA)') ? 'DSA' : topic, () => chooseTopic(topic));
}
el('shuffle').onclick = () => {
  const choices = Object.values(topics).flat().filter(topic => topic !== el('topic').value);
  chooseTopic(choices[Math.floor(Math.random() * choices.length)]);
};

// Autocomplete runs independently of lesson submission and never sends notes.
const field = el('topic');
const menu = el('topicOptions');
const normalize = value => value.trim().replace(/\s+/g, ' ').toLowerCase();
const catalog = Object.entries(topics).flatMap(([subject, names]) =>
  names.map(topic => ({topic, subject})));
// A full title and its parenthesized acronym should open the same saved path.
const aliases = new Map();
for (const {topic} of catalog) {
  const parts = topic.match(/^(.+) [(]([A-Z]+)[)]$/);
  if (parts) {
    aliases.set(normalize(parts[1]), topic);
    aliases.set(normalize(parts[2]), topic);
  }
}
function subjectTitle(value) {
  return aliases.get(normalize(value)) || value.trim();
}
const subjectKey = value => normalize(subjectTitle(value));
const cache = new Map();
const recentSearches = [];
let pending, generation = 0, active = -1, choices = [];

function closeMatches() {
  clearTimeout(pending);
  generation++;
  active = -1;
  choices = [];
  menu.hidden = true;
  menu.replaceChildren();
  field.setAttribute('aria-expanded', 'false');
  field.removeAttribute('aria-activedescendant');
  el('suggestions').hidden = false;
  el('topicHint').classList.remove('searching');
  el('topicHint').textContent = 'Type a topic to see related concepts.';
}

function highlight(index) {
  active = index;
  Array.from(menu.children).forEach((node, i) => {
    node.setAttribute('aria-selected', String(i === active));
  });
  const selected = menu.children[index];
  if (selected) {
    field.setAttribute('aria-activedescendant', selected.id);
    selected.scrollIntoView({block:'nearest'});
  } else field.removeAttribute('aria-activedescendant');
}

// A bare term can describe several disciplines. Keep the chosen meaning
// in the title so downstream lessons, paths and retries share its scope.
const meanings = new Map([
  ['trees', [['Trees in Data Structures','Computer Science'], ['Trees in Botany','Biology']]],
  ['graphs', [['Graph Data Structures','Computer Science'], ['Graph Theory','Mathematics'], ['Graphs and Charts','Data Visualisation']]],
  ['networks', [['Computer Networks','Computer Science'], ['Neural Networks','Machine Learning'], ['Electrical Networks','Circuit Theory']]],
  ['stacks', [['Stacks in Data Structures','Computer Science'], ['Technology Stacks','Software Engineering']]],
  ['vectors', [['Vectors in Linear Algebra','Mathematics'], ['Vectors in Mechanics','Physics'], ['Disease Vectors','Biology']]]
]);
function meaningsFor(value) {
  const term = normalize(value);
  return meanings.get(term) || meanings.get(term + 's');
}

function renderMatches(query, local, data, hint) {
  const previous = choices[active];
  const key = subjectKey(query);
  const exact = local.filter(item => subjectKey(item.topic) === key);
  const remote = data ? data.topics.map(({topic}) => ({topic, subject:data.subject})) : [];
  const seen = new Set();
  choices = [];
  // Keep the user's scope available even if a model suggests only narrower titles.
  const senses = meaningsFor(query);
  const direct = senses ? senses.map(([topic,subject]) => ({topic,subject})) : exact.length ? exact : data ? [] : [{topic:query, custom:true}];
  for (const item of [...direct, ...remote, ...local]) {
    const name = subjectKey(item.topic);
    if (seen.has(name) || (senses && name === key)) continue;
    seen.add(name);
    choices.push(item);
    if (choices.length === 5) break;
  }
  if (!senses && !seen.has(key)) choices.push({topic:query, custom:true});
  menu.replaceChildren();
  choices.forEach((item, index) => {
    const option = document.createElement('div');
    option.id = 'match-' + index;
    option.setAttribute('role','option');
    const title = document.createElement('strong');
    title.textContent = item.topic;
    const label = document.createElement('small');
    label.textContent = item.custom ? 'Explore this topic' :
      !senses && index === 0 && (exact.length || data) ? 'Best match · ' + item.subject : item.subject;
    option.append(title, label);
    option.onclick = () => chooseTopic(item.topic);
    menu.append(option);
  });
  menu.hidden = false;
  el('suggestions').hidden = true;
  field.setAttribute('aria-expanded', 'true');
  highlight(previous ? choices.findIndex(c => c.topic === previous.topic) : -1);
  el('topicHint').textContent = hint;
}

// The first results are synchronous, even during server startup.
const relatedTitles = [
  ['DSA','Arrays','Linked Lists','Trees','Graphs','Dynamic Programming','Sorting Algorithms'],
  ['Trees','Binary Trees','Binary Search Trees','Tree Traversal','AVL Trees','Heaps'],
  ['Graphs','Breadth-First Search','Depth-First Search','Shortest Paths','Minimum Spanning Trees'],
  ['Machine Learning','Linear Regression','Gradient Descent','Neural Networks','Classification','Clustering'],
  ['Neural Networks','Backpropagation','Activation Functions','Convolutional Neural Networks','Recurrent Neural Networks'],
  ['Gradient Descent','Learning Rate','Loss Functions','Stochastic Gradient Descent','Momentum'],
  ['Operating Systems','Process Scheduling','Deadlocks','Virtual Memory','File Systems'],
  ['Physics','Mechanics','Thermodynamics','Optics','Electromagnetism'],
  ['Photosynthesis','Light Reactions','Calvin Cycle','C4 Pathway','Photorespiration'],
  ['Finite State Machines','Mealy vs Moore Machines','Sequence Detectors','State Diagrams','State Minimization']
];
function instantMatches(query,level) {
  const key = subjectKey(query);
  const related = [], names = [...catalog];
  function group(subject, titles) {
    const matches = titles.map(topic => ({topic,subject}));
    if (subjectKey(subject) === key) related.push(...matches);
    names.push(...matches);
  }
  for (const path of savedPaths) {
    if (path.level === level) group(path.topic,path.topics.map(t => t.title));
  }
  for (const [subject,...titles] of relatedTitles) {
    group(subject,titles);
    names.push({topic:subjectTitle(subject),subject:'Subjects'});
  }
  const starts = [], inside = [];
  for (const item of names) {
    const name = subjectKey(item.topic);
    if (name.startsWith(key)) starts.push(item);
    else if (name.includes(key)) inside.push(item);
  }
  return [...starts,...related,...inside];
}

function suggest() {
  closeMatches();
  const query = field.value.trim();
  if (!query || state.busy || state.turns.length) return;
  const key = normalize(query), level = el('level').value;
  const local = instantMatches(query,level);
  if (meaningsFor(query)) {
    renderMatches(query,local,null,'Which subject do you mean? Choose a title below or add more detail.');
    return;
  }
  const cacheKey = level + ':' + key;
  const hint = 'Choose a title or press Enter to explore your topic.';
  const status = el('topicHint');
  if (cache.has(cacheKey) || key.length < 3 || !config) {
    renderMatches(query, local, cache.get(cacheKey), !config ? 'Connecting to the classroom…' : hint);
    return;
  }
  const version = generation;
  renderMatches(query, local, null, 'Finding related topics…');
  status.classList.add('searching');
  async function fetchMatches(retry = false) {
    if (version !== generation) return;
    if (state.busy || state.turns.length) return closeMatches();
    const now = Date.now();
    while (recentSearches.length && recentSearches[0] <= now - 60000) recentSearches.shift();
    // Leave at least six of the 15 hosted requests per minute for teaching.
    if (recentSearches.length >= 9) {
      const delay = Math.max(100,60050 + recentSearches[0] - now);
      status.textContent = 'More suggestions in ' + Math.ceil(delay/1000) + 's. You can explore now.';
      pending = setTimeout(() => fetchMatches(retry),delay);
      return;
    }
    recentSearches.push(now);
    status.textContent = retry ? 'Retrying topic search…' : 'Finding related topics…';
    try {
      const data = await request('discover', {level,query,notes:'',autocomplete:true});
      if (version !== generation) return;
      if (cache.size >= 40) cache.delete(cache.keys().next().value);
      cache.set(cacheKey,data);
      renderMatches(query,local,data,hint);
    } catch (error) {
      if (version !== generation) return;
      if (!retry && (!error.status || error.status >= 500 || error.status === 408)) {
        status.textContent = 'Retrying topic search…';
        pending = setTimeout(() => fetchMatches(true),1000);
        return;
      }
      status.textContent = [403,429].includes(error.status) ? error.message :
        'Could not load more suggestions. Press Enter to explore your topic.';
    }
    if (version === generation) status.classList.remove('searching');
  }
  pending = setTimeout(fetchMatches,500);
}

el('level').onchange = () => { if (field.value.trim()) suggest(); };
field.oninput = event => event.isComposing ? closeMatches() : suggest();
field.oncompositionend = suggest;
field.onclick = () => { if (menu.hidden && field.value.trim()) suggest(); };
field.onkeydown = event => {
  if (event.isComposing || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') closeMatches();
  if (['ArrowDown', 'ArrowUp'].includes(event.key) && field.value.trim()) {
    event.preventDefault();
    if (menu.hidden) suggest();
    if (!choices.length) return;
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    highlight(active < 0 ? (direction > 0 ? 0 : choices.length - 1)
                         : (active + direction + choices.length) % choices.length);
  }
  if (event.key === 'Enter' && active >= 0) {
    event.preventDefault();
    chooseTopic(choices[active].topic);
  }
};
menu.onmousedown = event => event.preventDefault();
document.addEventListener('click', event => {
  if (!menu.hidden && event.target !== field && !menu.contains(event.target)) closeMatches();
});
field.addEventListener('keydown', event => {
  if (event.key === 'Tab') closeMatches();
});

function openTopicFinder() {
  if (state.busy || state.turns.length) return;
  if (!config) return statusText('Wait for the language options to load.');
  const notes = el('notes').value.trim();
  if (!notes) return statusText('Paste notes or read a file first.');
  el('discoverQuery').value = '';
  el('discoverInclude').checked = true;
  el('discoverNoteSize').textContent = notes.length + ' characters';
  el('discoverStatus').textContent = '';
  el('discoverResults').hidden = true;
  el('discoverChoices').replaceChildren();
  el('discoverDialog').showModal();
  el('discoverQuery').focus();
}
el('discoverNotes').onclick = openTopicFinder;
el('discoverForm').onsubmit = event => {
  event.preventDefault();
  const query = el('discoverQuery').value.trim();
  const notes = el('discoverInclude').checked ? el('notes').value.trim() : '';
  if (!query && !notes) {
    el('discoverStatus').textContent = 'Describe a topic or include your reference notes.';
    return;
  }
  if (state.busy || state.turns.length) return;
  el('discoverStatus').textContent = 'Identifying topics with Sarvam...';
  el('discoverResults').hidden = true;
  run('Identifying lesson topics...', async () => {
    try {
      const data = await request('discover', {level:el('level').value, query, notes});
      el('discoverSubject').textContent = data.subject;
      const list = el('discoverChoices');
      list.replaceChildren();
      for (const result of data.topics) {
        const choice = button(list, '', () => chooseTopic(result.topic));
        choice.className = 'topic-choice';
        const content = document.createElement('span');
        const title = document.createElement('strong');
        title.textContent = result.topic;
        const hint = document.createElement('small');
        hint.textContent = result.why;
        content.append(title, hint);
        const icon = document.createElement('i');
        drawIcon(icon, 'right');
        choice.append(content, icon);
      }
      el('discoverResults').hidden = false;
      el('discoverStatus').textContent = '';
    } catch (e) {
      el('discoverStatus').textContent = e.message;
      return e.message;
    }
  });
};

function iconToggle(id, active, label, name) {
  const control = el(id);
  control.title = label;
  control.setAttribute('aria-label', label);
  control.setAttribute('aria-pressed', String(active));
  drawIcon(control.querySelector('i'), active ? 'collapse' : name);
}
function focusMode(active) {
  document.body.classList.toggle('focused', active);
  iconToggle('focus', active, active ? 'Show lesson details' : 'Expand conversation', 'focus');
}
el('focus').onclick = () => focusMode(!document.body.classList.contains('focused'));
el('full').hidden = !document.fullscreenEnabled;
el('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    statusText('Full screen is unavailable in this browser.');
  }
};
document.onfullscreenchange = () => {
  const on = Boolean(document.fullscreenElement);
  iconToggle('full', on, on ? 'Exit full screen' : 'Full screen', 'expand');
};
document.addEventListener('keydown', e => {
  if (state.busy || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && document.body.classList.contains('focused')) focusMode(false);
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.repeat) {
    e.preventDefault();
    if (!el('pathView').hidden) return;
    if (!el('actions').hidden) el('go').click();
    else if (!el('teach').hidden && !el('lesson').hidden) {
      if (!el('exam').hidden) el('ask').click();
      else if (!el('compose').hidden) el('send').click();
    }
  }
});

// Keep only the syllabus and self-ratings on this device. Never store notes or chat.
let trail = [];
const maxDepth = 16;
const branch = () => trail.at(-1) || currentPath;
const context = () => [currentPath.topic, ...trail.map(t => t.title)];
function validTopics(items, depth = 0) {
  return depth <= maxDepth && Array.isArray(items) && items.every(t =>
    t && typeof t.title === 'string' && t.title.length <= 90 && difficulties.includes(t.difficulty) &&
    (!t.status || ratings.includes(t.status)) &&
    (!t.topics || validTopics(t.topics, depth + 1)) &&
    (!t.previous || validTopics(t.previous, depth + 1)));
}
const pathKey = 'teachback.paths.v1';
const difficulties = ['Easy', 'Medium', 'Hard'];
const ratings = ['Reviewed', 'Mastered', 'Needs revision'];
let currentPath, selectedTopic, filter = 'All', savedPaths = [], persistent = true;
try {
  const stored = JSON.parse(localStorage.getItem(pathKey) || '[]');
  savedPaths = stored.filter(p => p && typeof p.topic === 'string' &&
    [...el('level').options].some(o => o.value === p.level) &&
    p.topics?.length && validTopics(p.topics) && (!p.previous || validTopics(p.previous))).slice(0, 8);
} catch { persistent = false; }

function savePaths() {
  try {
    localStorage.setItem(pathKey, JSON.stringify(savedPaths));
    persistent = true;
  } catch { persistent = false; }
  el('storageHint').textContent = persistent
    ? 'Your last 8 paths and self-ratings are saved in this browser. Notes and chats stay out of saved paths.'
    : 'Storage unavailable. This path is only available until you refresh.';
}
function showSaved(query) {
  const list = el('savedList');
  list.replaceChildren();
  for (const path of savedPaths) {
    if (!normalize(subjectTitle(path.topic) + ' ' + path.level).includes(query)) continue;
    button(list, path.topic + ' · ' + path.level, () => {
      el('library').close();
      showNotes(false);
      openPath(path);
    }).className = 'light';
  }
  el('saved').hidden = !list.childElementCount;
}
function pathMode(open) {
  el('workspace').classList.toggle('browsing', open);
  el('pathView').hidden = !open;
  el('topics').hidden = open || !!state.turns.length;
}
function openPath(path) {
  currentPath = path;
  trail = [];
  selectedTopic = null;
  filter = 'All';
  field.value = path.topic;
  el('level').value = path.level;
  savedPaths = [path, ...savedPaths.filter(p => p !== path)].slice(0, 8);
  savePaths();
  renderPath();
}
// Each branch owns its own list. Only request the branch the learner opens.
function progressOf(topics) {
  let total = 0, mastered = 0, reviewed = 0;
  for (const entry of topics) {
    total++;
    if (entry.status === 'Mastered') mastered++;
    if (entry.status) reviewed++;
    if (entry.topics) {
      const child = progressOf(entry.topics);
      total += child.total;
      mastered += child.mastered;
      reviewed += child.reviewed;
    }
  }
  return {total, mastered, reviewed};
}

function renderPath() {
  pathMode(true);
  const names = context();
  el('trail').replaceChildren();
  names.slice(0,-1).forEach((name, i) => {
    button(el('trail'), name, () => {
      if (state.busy) return;
      trail.length = i;
      filter = 'All';
      renderPath();
    });
    const arrow = document.createElement('i');
    drawIcon(arrow, 'right');
    el('trail').append(arrow);
  });
  el('pathTitle').textContent = names.at(-1);
  el('pathContext').textContent = currentPath.level + ' · ' + lang();
  const {topics} = branch();
  const progress = progressOf(topics);
  el('totals').textContent = progress.mastered + ' of ' + progress.total + ' topics mastered';
  el('pathMeter').max = progress.total;
  el('pathMeter').value = progress.mastered;
  el('source').textContent = branch().provider ? 'Generated by ' + branch().provider : '';
  el('legacy').hidden = trail.length > 0 || currentPath.version === 2;
  el('filters').replaceChildren();
  for (const label of ['All', ...difficulties]) {
    if (label !== 'All' && !topics.some(t => t.difficulty === label)) continue;
    button(el('filters'), label, () => { filter = label; renderRows(); });
  }
  renderRows();
  el('previous').open = false;
  el('previous').hidden = !branch().previous?.length;
  el('previousList').replaceChildren();
  for (const entry of branch().previous || []) addRow(el('previousList'), entry, '–');
  el('pathView').scrollTop = 0;
  el('pathTitle').focus({preventScroll:true});
  window.scrollTo(0,0);
}

function addRow(list, topic, number) {
  const row = document.createElement('div');
  row.className = 'syllabus-row';
  row.dataset.difficulty = topic.difficulty;
  row.dataset.status = topic.status || '';
  const open = button(row, '', () => expand(topic));
  open.className = 'open-topic';
  open.setAttribute('aria-label', 'Explore ' + topic.title);
  const label = document.createElement('span');
  label.textContent = number;
  const name = document.createElement('span');
  name.textContent = topic.title;
  const arrow = document.createElement('i');
  drawIcon(arrow, 'right');
  const status = document.createElement('span');
  status.className = 'topic-status';
  status.textContent = topic.status || 'Unattempted';
  if (topic.topics) {
    const {reviewed, total} = progressOf(topic.topics);
    const detail = document.createElement('small');
    detail.textContent = reviewed + ' of ' + total + ' subtopics reviewed';
    name.append(detail);
  }
  open.append(label, name, arrow);
  const difficulty = document.createElement('span');
  difficulty.className = 'difficulty';
  difficulty.textContent = topic.difficulty;
  row.append(status, difficulty);
  const teach = button(row, 'Teach', () => step(false, topic));
  teach.setAttribute('aria-label', 'Teach ' + topic.title);
  teach.className = 'light';
  list.append(row);
}

function renderRows() {
  for (const b of el('filters').children) b.setAttribute('aria-pressed', String(filter === b.textContent));
  const list = el('pathList');
  list.replaceChildren();
  branch().topics.forEach((topic, index) => {
    if (filter === 'All' || filter === topic.difficulty) addRow(list, topic, String(index + 1).padStart(2, '0'));
  });
}

function expand(entry) {
  if (state.busy) return;
  if (trail.length >= maxDepth) return statusText('Choose Teach to start a lesson at this depth.');
  const visit = () => {
    trail.push(entry);
    filter = 'All';
    renderPath();
  };
  if (entry.topics) return visit();
  run('Finding subtopics…', async () => {
    const result = await request('path', {topic:entry.title, ancestors:context(), level:currentPath.level});
    entry.topics = result.topics;
    entry.provider = result.provider;
    savePaths();
    visit();
  });
}

// Refresh a single level, keeping matching child branches and earlier work.
function updateTopics(node, topics) {
  const old = new Map([...(node.previous || []), ...node.topics].map(item => [normalize(item.title), item]));
  node.topics = topics.map(item => {
    const key = normalize(item.title);
    const existing = old.get(key);
    old.delete(key);
    return existing ? {...existing, ...item} : item;
  });
  node.previous = [...old.values()].filter(t => t.status || t.topics);
}

el('regenerate').onclick = () => {
  run('Refreshing this list…', async () => {
    const ancestors = context();
    const topic = ancestors.pop();
    const {topics, provider} = await request('path', {topic:subjectTitle(topic), level:currentPath.level, ancestors});
    updateTopics(branch(), topics);
    branch().provider = provider;
    if (!trail.length) currentPath.version = 2;
    savePaths();
    filter = 'All';
    renderPath();
    return 'Updated this list. Your earlier progress is saved.';
  });
};

function explore() {
  const topic = subjectTitle(field.value);
  if (!topic) return statusText('Enter a topic to explore.');
  const level = el('level').value;
  const existing = savedPaths.find(p => p.level === level && subjectKey(p.topic) === subjectKey(topic));
  if (existing?.version === 2) return openPath(existing);
  run('Building your learning path…', async () => {
    const {topics, provider} = await request('path', {topic, level});
    const path = existing || {topic, level, topics:[]};
    updateTopics(path, topics);
    path.topic = topic;
    path.version = 2;
    path.provider = provider;
    openPath(path);
  });
}
function editPath() {
  pathMode(false);
  currentPath = null;
  field.focus();
}
el('editPath').onclick = editPath;
el('forget').onclick = () => {
  if (!confirm('Remove this learning path and its progress from this browser?')) return;
  savedPaths = savedPaths.filter(p => p !== currentPath);
  savePaths();
  editPath();
  if (!persistent) statusText('Storage unavailable. Could not update saved paths.');
};
document.querySelector('nav a').onclick = () => {
  if (!state.busy && !el('pathView').hidden) editPath();
};
function rate(status) {
  selectedTopic.status = status;
  savePaths();
  el('mastered').setAttribute('aria-pressed', String(status === 'Mastered'));
  el('revise').setAttribute('aria-pressed', String(status === 'Needs revision'));
  if (!persistent) statusText('Storage unavailable. Progress only lasts until refresh.');
}
el('mastered').onclick = () => rate('Mastered');
el('revise').onclick = () => rate('Needs revision');
el('returnPath').onclick = () => {
  if ((!state.report || el('answer').value.trim()) && !confirm('Leave this lesson and clear the conversation?')) return;
  clearLesson();
  renderPath();
};
function clearLesson() {
  clearInterval(state.clock);
  focusMode(false);
  document.body.classList.remove('in-lesson');
  document.querySelectorAll('audio').forEach(a => a.pause());
  Object.assign(state, {turns: [], record: [], report: '', tests: 0, recentTests: [], job: null});
  selectedTopic = null;
  el('chat').replaceChildren();
  el('teach').reset();
  el('notes').readOnly = false;
  el('notes').placeholder = 'Paste or check your notes here before starting.';
  el('notesInfo').textContent = 'Read file sends the document to Sarvam. Check the text before starting.';
  el('notesBack').querySelector('span').textContent = 'Back to setup';
  el('setupLabel').textContent = 'Lesson setup';
  el('summaryState').textContent = 'Current lesson';
  el('progress').textContent = 'Correct the mistake in your own words.';
  el('timer').textContent = '00:00';
  el('testHint').textContent = 'Ask your student to apply your explanation.';
  el('reviewHint').textContent = 'See what stuck and what to revisit.';
  el('meta').textContent = 'Waiting to start';
  el('download').removeAttribute('href');
  el('dub').textContent = 'Create audio recap';
  el('dubLang').parentElement.hidden = false;
  el('recap').open = false;
  for (const id of ['start','welcome','defaults','noteEditor','discoverNotes','teach','dub']) el(id).hidden = false;
  for (const id of ['lesson','summary','focus','assess','finish','viewReview','rating','download']) el(id).hidden = true;
  showTest(false);
  showNotes(false);
  counts();
  state.retry = null;
}

function startClassroom() {
  pathMode(false);
  document.body.classList.add('in-lesson');
  for (const id of ['welcome','start','topics','defaults','noteEditor','discoverNotes']) el(id).hidden = true;
  for (const id of ['lesson','summary','focus']) el(id).hidden = false;
  el('title').textContent = payload().topic;
  el('sessionLang').textContent = el('level').value + ' · ' + lang();
  el('setupLabel').textContent = 'Lesson';
  el('notesBack').querySelector('span').textContent = 'Back to lesson';
  el('notes').readOnly = true;
  el('notes').placeholder = 'No notes were added to this lesson.';
  el('notesInfo').textContent = 'Start a new lesson to change your reference notes.';
  showNotes(false);
  const start = Date.now();
  state.clock = setInterval(() => {
    const elapsed = Math.floor((Date.now() - start) / 1000);
    el('timer').textContent = [Math.floor(elapsed / 60), elapsed % 60].map(v => String(v).padStart(2, '0')).join(':');
  }, 1000);
  if (matchMedia('(max-width: 860px)').matches) window.scrollTo(0,0);
}
function progress() {
  const explanations = Math.floor(state.turns.length / 2);
  if (explanations) {
    el('progress').textContent = explanations + (explanations === 1 ? ' explanation shared.' : ' explanations shared.');
  }
  if (state.tests) el('testHint').textContent = state.tests + (state.tests === 1 ? ' question answered.' : ' questions answered.');
  for (const [i, id] of ['explainStep','testStep','reviewStep'].entries()) {
    const done = [explanations, state.tests, state.report];
    const next = !explanations ? 0 : state.tests ? 2 : 1;
    el(id).classList.toggle('done', Boolean(done[i]));
    el(id).classList.toggle('now', !state.report && i === next);
  }
}
function showTest(open) {
  el('exam').hidden = !open;
  el('compose').hidden = open || state.turns.length >= 19;
  el('answer').required = !el('compose').hidden;
  el('test').setAttribute('aria-expanded', String(open));
  el('test').querySelector('span').textContent = open ? 'Cancel test' : 'Test ' + student;
  if (open) el('question').focus();
}

function renderMastery(root, report) {
  const lines = [];
  function add(parent, type, text, cls = '') {
    const node = document.createElement(type);
    node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
  }
  root.className = 'mastery';
  const labels = {accuracy:'Accuracy', clarity:'Clarity', examples:'Examples', application:'Student application'};
  const {score, rated} = masteryScore(report.scores);
  const header = add(root,'div','','mastery-head');
  add(header,'strong',score + '/100');
  add(header,'span','AI estimate · ' + rated.length + ' of 4 skills rated');
  lines.push(score + '/100 · AI estimate');
  const grid = add(root,'div','','skills');
  for (const [key,label] of Object.entries(labels)) {
    const n = report.scores[key];
    const value = n === null ? 'Not assessed' : n + '/4';
    const item = add(grid,'div','','skill');
    add(item,'span',label);
    add(item,'strong',value);
    if (n !== null) {
      const bar = add(item,'progress','');
      bar.max = 4;
      bar.value = n;
      bar.setAttribute('aria-label',label);
    }
    lines.push(label + ' · ' + value);
  }
  const quote = state.turns[report.evidence * 2 - 1];
  const tests = report.assessedTests == null ? 'Student test performance'
    : 'Student test performance · ' + report.assessedTests + ' of ' + state.recentTests.length + ' recent tests scored';
  const sections = [
    ['Your explanation ' + report.evidence, quote, 'blockquote'],
    ['What came through', report.strength],
    ['What to revisit', report.gap],
    [tests, report.test || 'No test taken. Application was left out of your score.'],
    ['Try next', report.practice]
  ];
  for (const [title,body,tag] of sections) {
    add(root,'h3',title);
    add(root,tag || 'p',body);
    lines.push('\n' + title + '\n' + body);
  }
  const details = add(root,'details','');
  add(details,'summary','How the estimate works');
  add(details,'p','The first three skills assess your explanations. Student application averages the relevant answers from the last three tests. Each rated skill has equal weight. 0 means incorrect, 1 major gaps, 2 partial, 3 solid and 4 excellent. Unassessed skills are excluded.');
  return lines.join('\n');
}

function bubble(name, text, style = '', report = null) {
  const card = document.createElement('aside');
  card.className = style;
  const tag = document.createElement('b');
  if (style === '' || style === 'exam') {
    const label = document.createElement('span');
    label.dataset.student = '';
    label.textContent = student;
    tag.append(label, ' · ' + name);
  } else tag.textContent = name;
  withIcon(tag, ({human:'user',report:'checklist',exam:'flask'})[style] || 'bot');
  const words = document.createElement('div');
  const transcript = report ? renderMastery(words,report) : text;
  if (!report) words.textContent = text;
  state.record.push({tag, text:transcript});
  words.lang = config.languages[lang()][0];
  card.append(tag, words);
  if (style !== 'human' && text.length <= 2500) {
    const tools = document.createElement('div');
    tools.className = 'tools';
    card.append(tools);
    let player;
    withIcon(button(tools, 'Listen', () => run('Voicing the answer…', async () => {
      if (!player) {
        const data = await request('listen', {text});
        player = new Audio('data:audio/wav;base64,' + data.audio);
        player.controls = true;
        card.append(player);
      }
      document.querySelectorAll('audio').forEach(a => a.pause());
      player.currentTime = 0;
      await player.play();
    })), 'play');
    const select = document.createElement('select');
    select.setAttribute('aria-label','Translation language');
    options(select, lang(), lang() === 'English' ? 'Hindi' : 'English');
    tools.append(select);
    const result = document.createElement('output');
    card.append(result);
    button(tools, 'Translate', () => run('Translating…', async () => {
      const data = await request('translate', {text, target:select.value});
      result.lang = config.languages[select.value][0];
      result.textContent = data.text;
    }));
  }
  el('chat').append(card);
  requestAnimationFrame(() => {
    const chat = el('chat');
    chat.scrollTop += card.getBoundingClientRect().top - chat.getBoundingClientRect().top - 12;
  });
}

function payload(subtopic = selectedTopic) {
  const retry = state.retry;
  const subject = subtopic ? {topic:subtopic.title, parent:context().join(' > ')} : {topic:subjectTitle(field.value)};
  if (!subtopic && retry && retry.topic === field.value && retry.parent) {
    subject.topic = retry.topic;
    subject.parent = retry.parent;
  }
  return {...subject, level:el('level').value, notes:el('notes').value.trim(), turns:state.turns};
}

function step(review=false, subtopic=selectedTopic) {
  const answer = el('answer').value.trim();
  const first = !state.turns.length;
  if (!payload().topic || (!first && !review && !answer)) return statusText('Please enter some text.');
  if (review && answer && !confirm('Review only your submitted explanations? The current draft will be skipped.')) return;
  run(review ? 'Reviewing your teaching…' : student + ' is thinking…', async () => {
    const next = first || review ? state.turns : [...state.turns,answer];
    const data = await request('lesson', {...payload(subtopic),turns:next,review,
      tests:review ? state.recentTests : undefined});
    if (first) selectedTopic = subtopic;
    if (!first && !review) bubble('You',answer,'human');
    if (review) {
      state.report = data.text;
      if (data.report) rememberReview(data.report);
      if (selectedTopic) {
        el('rating').hidden = false;
        rate(selectedTopic.status || 'Reviewed');
      }
      clearInterval(state.clock);
      focusMode(false);
      showNotes(false);
      el('focus').hidden = true;
      el('summaryState').textContent = 'Lesson complete';
      el('reviewHint').textContent = 'Your teaching review is in the conversation.';
      if (!state.tests) el('testHint').textContent = 'No test questions asked.';
      el('viewReview').hidden = false;
      bubble(data.report ? 'Mastery report' : 'Teaching review',data.text,'report',data.report);
      el('teach').hidden = true;
      el('finish').hidden = false;
      el('plan').hidden = !config.planner;
      el('viva').hidden = !config.voice;
      options(el('dubLang'),lang() === 'Hinglish' ? 'Hindi' : lang(),lang() === 'English'?'Hindi':'English');
      el('meta').textContent = 'Lesson complete';
    } else {
      state.turns = [...next, data.text];
      if (first) startClassroom();
      bubble(data.focus || 'Student',data.text);
      el('answer').value = '';
      el('assess').hidden = state.turns.length < 3;
      showTest(false);
      el('meta').textContent = 'Round '+Math.ceil(state.turns.length/2);
    }
    progress();
    counts();
    return data.warning;
  });
}

async function record(id, target, language) {
  const control = el(id);
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    return;
  }
  if (state.busy) return;
  const oldLabel = Array.from(control.childNodes);
  let stream;
  try {
    state.busy = true;
    lock(true);
    if (!navigator.mediaDevices || !window.MediaRecorder) throw Error('Use Chrome or Edge for voice input.');
    stream = await navigator.mediaDevices.getUserMedia({audio:true});
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach(t=>t.stop());
      const audio = new Blob(chunks,{type:recorder.mimeType.split(';')[0]});
      control.replaceChildren(...oldLabel);
      control.classList.remove('recording');
      state.busy = false;
      lock(false);
      if (!audio.size) return statusText('No audio recorded.');
      run('Transcribing your voice…',async () => {
        const {text} = await request(id, {}, audio, language);
        const field = el(target);
        const joined = (field.value+' '+text).trim();
        field.value = joined.slice(0,field.maxLength);
        counts();
        return joined.length > field.maxLength ? 'Text shortened to fit. Review before sending.' : 'Check the transcript before sending.';
      });
    };
    recorder.start();
    control.disabled = false;
    control.classList.add('recording');
    let remaining = 25;
    control.textContent = 'Stop · 25s';
    statusText('Recording locally. Stopping sends this clip to Sarvam.');
    timer = setInterval(()=>{
      control.textContent = 'Stop · '+(--remaining)+'s';
      if (remaining <= 0 && recorder.state === 'recording') recorder.stop();
    },1000);
  } catch (e) {
    if (stream) stream.getTracks().forEach(t=>t.stop());
    state.busy = false;
    lock(false);
    statusText('Microphone unavailable. Check browser permissions or type instead.');
  }
}

el('speak').onclick = () => record('speak','answer',lang());
el('dictate').onclick = () => record('dictate','notes',el('docLang').value);
el('read').onclick = () => {
  const file = el('file').files[0];
  if (!file || file.size > (config?.uploadMB || 5) * 1000000) return statusText(`Select a PDF, PNG or JPEG up to ${config?.uploadMB || 5} MB.`);
  if (el('notes').value && !confirm('Replace existing notes with the document text?')) return;
  run('Reading your document…', async () => {
    const data = await request('notes',{},file,el('docLang').value);
    el('notes').value = data.text;
    counts();
    return data.partial ? 'Partial text only. Check the notes before starting.' : 'Check your notes before you start.';
  });
};
el('start').onsubmit = e => {
  e.preventDefault();
  closeMatches();
  if (!config || state.turns.length || state.busy) return;
  if (meaningsFor(field.value)) {
    field.focus();
    suggest();
    return;
  }
  if (e.submitter === el('quick')) step();
  else explore();
};
el('teach').onsubmit = e => {
  e.preventDefault();
  if (!el('exam').hidden) el('ask').click();
  else if (!el('compose').hidden) step();
};
el('review').onclick = () => step(true);
el('reset').onclick = () => {
  if (confirm('Start a new lesson? This will clear your current conversation.')) location.reload();
};
el('test').onclick = () => showTest(el('exam').hidden);
el('viewReview').onclick = () => {
  showNotes(false);
  el('finish').scrollIntoView({block:'center'});
};
el('ask').onclick = () => run(student + ' is taking the test…',async () => {
  const question = el('question').value.trim();
  if (!question) return 'Enter a test question.';
  const {text} = await request('exam',{...payload(),question});
  bubble('Your test',question,'human');
  bubble('From memory',text,'exam');
  state.recentTests.push({question,answer:text,after:Math.floor(state.turns.length / 2)});
  if (state.recentTests.length > 3) state.recentTests.shift();
  el('question').value = '';
  state.tests++;
  showTest(false);
  progress();
});
el('save').onclick = () => {
  const a = document.createElement('a');
  const transcript = state.record.map(({tag,text})=>tag.textContent+'\n'+text).join('\n\n');
  const blob = new Blob(['TeachBack · '+el('title').textContent+' · '+lang()+'\n\n'+transcript],{type:'text/plain;charset=utf-8'});
  a.href = URL.createObjectURL(blob);
  a.download = 'TeachBack-lesson.txt';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
el('plan').onclick = () => {
  if (!confirm('Send your topic and review to your configured managed agent? Sarvam stores agent sessions.')) return;
  run('Building your plan…',async () => {
    const {text} = await request('plan',{topic:payload().topic,text:state.report});
    bubble('Three-day revision plan',text,'report');
    el('plan').hidden = true;
  });
};
el('dub').onclick = () => {
  const target = el('dubLang').value;
  if (!state.job && !confirm('Use additional Sarvam credits to dub up to one minute into '+target+'?')) return;
  run('Creating a dubbed revision clip…',async () => {
    if (!state.job) {
      state.job = (await request('dub',{text:state.report,target})).job;
      el('dubLang').parentElement.hidden = true;
      el('dub').textContent = 'Check existing job';
    }
    for (let i=0;i<30;i++) {
      await new Promise(resolve=>setTimeout(resolve,4000));
      const {url} = await request('export',{job:state.job});
      if (url) {
        el('download').href = url;
        el('download').hidden = false;
        el('dub').hidden = true;
        return 'Audio recap ready.';
      }
    }
    return 'Still processing. Check the existing job again later.';
  });
};
fetch('/config').then(r=>{
  if (!r.ok) throw Error('Server unavailable.');
  return r.json();
}).then(data=>{
  config=data;
  el('uploadMB').textContent = data.uploadMB || 5;
  el('recap').hidden = Boolean(data.hosted);
  options(el('lang'),null,'Hinglish');
  options(el('docLang'),null,'English');
  el('go').disabled = el('quick').disabled = false;
  if (!menu.hidden && field.value.trim()) suggest();
}).catch(()=>{
  config = null;
  closeMatches();
  el('go').disabled = true;
  el('start').querySelector('.intro').textContent = 'Could not load the classroom. Refresh the page to retry.';
});

// Only store lesson metadata and numeric results. Never persist the transcript or notes.
const historyKey = 'teachback.reviews.v1';
let temporaryHistory = null;
function masteryScore(scores) {
  const rated = Object.values(scores).filter(n => n !== null);
  return {rated, score: Math.round(25 * rated.reduce((sum,n) => sum+n,0) / rated.length)};
}
function reviews() {
  if (temporaryHistory) return temporaryHistory;
  try {
    const rows = JSON.parse(localStorage.getItem(historyKey) || '[]');
    return rows.filter(r => r && typeof r.topic === 'string' && r.topic.trim() && r.topic.length <= 100 &&
      typeof r.parent === 'string' && r.parent.length <= 1800 &&
      typeof r.language === 'string' && typeof r.level === 'string' &&
      Number.isFinite(r.date) && Number.isFinite(new Date(r.date).getTime()) &&
      Array.isArray(r.skills) && r.skills.length === 4 && r.skills[0] !== null &&
      r.skills.every(n => n === null || (Number.isFinite(n) && n >= 0 && n <= 4))).slice(0,100);
  } catch { return []; }
}
function storeReviews(rows) {
  try {
    if (rows.length) localStorage.setItem(historyKey, JSON.stringify(rows));
    else localStorage.removeItem(historyKey);
    temporaryHistory = null;
  } catch { temporaryHistory = rows; }
}
function rememberReview({scores}) {
  const {topic, parent = '', level} = payload();
  const skills = [scores.accuracy, scores.clarity, scores.examples, scores.application];
  storeReviews([{topic,parent,level,language:lang(),date:Date.now(),skills}, ...reviews()].slice(0,100));
}
function dayIndex(time) {
  const d = new Date(time);
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) / 86400000;
}
function summarize(rows, now = Date.now()) {
  const days = new Set(rows.map(r => dayIndex(r.date)));
  const today = dayIndex(now);
  let streak = 0;
  for (let d = days.has(today) ? today : today-1; days.has(d); d--) streak++;
  const latest = new Map();
  const history = rows.map(row => {
    const key = JSON.stringify([subjectKey(row.topic),normalize(row.parent),row.level]);
    const item = {...row, score:masteryScore(row.skills).score};
    if (!latest.has(key)) latest.set(key,item);
    return item;
  });
  const topics = [...latest.values()];
  const strong = topics.filter(r => r.score >= 80).length;
  const average = history.length ? Math.round(history.reduce((sum,r) => sum+r.score,0)/history.length) : '—';
  const next = topics.sort((a,b) => a.score-b.score || a.date-b.date)[0];
  return {history,topics,strong,average,next,streak};
}
function retryLesson(row) {
  if (!config || state.busy) return;
  if ((state.turns.length || el('notes').value || el('file').files.length) &&
      !confirm('Start a fresh lesson? This clears the current conversation and notes. Your scores will stay saved.')) return;
  el('learning').close();
  clearLesson();
  editPath();
  el('notes').value = el('file').value = '';
  counts();
  state.retry = row;
  chooseTopic(row.topic);
  el('level').value = row.level;
  el('lang').value = row.language;
  if (!el('level').value) el('level').value = 'Undergraduate';
  if (!el('lang').value) el('lang').value = 'Hinglish';
  step();
}
function openDashboard() {
  const {history,topics,strong,average,next,streak} = summarize(reviews());
  const metrics = el('metrics'), hero = el('recommend'), log = el('lessonLog');
  for (const node of [metrics,hero,log]) node.replaceChildren();
  function add(root,tag,text) {
    const node = document.createElement(tag);
    node.textContent = text;
    root.append(node);
    return node;
  }
  for (const [label,value] of [['Topics taught',topics.length],['Avg. mastery',average],
      ['Day streak',streak],['Strong topics',strong]]) {
    const tile = add(metrics,'div','');
    add(tile,'span',label);
    add(tile,'strong',value);
  }
  el('clearHistory').hidden = !next;
  if (!next) {
    add(hero,'small','GET STARTED');
    add(hero,'h3','Teach your first lesson');
    add(hero,'p','Explain a concept, then choose “Review my teaching” to see your first score and revision suggestion.');
    button(hero,'Back to classroom',()=>el('learning').close()).className = 'primary';
    add(log,'p','No reviewed lessons yet.');
  } else {
    const prompts = [
      'State the rule, then give a counterexample to the misconception.',
      'Explain the idea in two short sentences without jargon.',
      'Use a concrete example and walk through it step by step.',
      'Ask your student to apply the rule to a different situation.'
    ];
    const weakest = next.skills.indexOf(Math.min(...next.skills.filter(n => n !== null)));
    add(hero,'small',next.score < 80 ? 'REVISE NEXT' : 'KEEP IT FRESH');
    add(hero,'h3',next.topic);
    add(hero,'p',next.level+' · '+next.language+' · Latest score '+next.score+'/100');
    add(hero,'p',next.score === 100 ? 'Try a harder example and test your student on an exception.' : prompts[weakest]);
    button(hero,'Teach again →',()=>retryLesson(next)).className = 'primary';
    const date = new Intl.DateTimeFormat(undefined,{day:'numeric',month:'short',year:'numeric'});
    for (const row of history) {
      const line = add(log,'div','');
      const info = add(line,'div','');
      add(info,'b',row.topic);
      add(info,'span',[row.parent,row.level,row.language,date.format(row.date)].filter(Boolean).join(' · '));
      const mark = add(line,'strong',row.score+'/100');
      mark.className = row.score >= 80 ? 'strong-score' : 'revise-score';
      button(line,'Retry',()=>retryLesson(row)).className = 'light';
    }
  }
  el('storageInfo').textContent = (temporaryHistory ? 'Storage unavailable. Changes last until refresh.' :
    'Last 100 reviews on this browser only. Clearing history keeps your learning paths.') +
    ' AI estimates are averaged across reviews. A latest score of 80 or higher counts as strong at that level.';
  if (!el('learning').open) el('learning').showModal();
  el('learning').scrollTop = 0;
}
el('dashboard').onclick = el('showProgress').onclick = openDashboard;
el('clearHistory').onclick = () => {
  if (confirm('Remove all lesson scores and streaks from this browser?')) {
    storeReviews([]);
    openDashboard();
  }
};
