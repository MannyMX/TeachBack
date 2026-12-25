'use strict';
const el = id => document.getElementById(id);
const lang = () => el('lang').value;
const statusText = text => { el('status').textContent = text; };
const state = { turns: [], record: [], report: '', busy: false };
let config, recorder, timer;

function options(select, skip, preferred) {
  select.replaceChildren();
  for (const [name, [, label]] of Object.entries(config.languages)) {
    if (name === skip || (select.id !== 'lang' && name === 'Hinglish')) continue;
    select.add(new Option(label === name ? name : label + ' · ' + name, name));
  }
  if ([...select.options].some(o => o.value === preferred)) select.value = preferred;
}

async function request(path, args, file, language) {
  const init = file ? {headers: {'X-Language': language}, body: file} :
    {headers: {'Content-Type':'application/json'}, body:JSON.stringify({language:lang(), ...args})};
  const r = await fetch('/'+path, {method:'POST', ...init});
  const data = await r.json();
  if (!r.ok) throw Error(data.error || 'Please retry.');
  return data;
}

function lock(locked) {
  document.querySelectorAll('button, textarea, select, input').forEach(x => x.disabled = locked);
}
async function run(label, action) {
  if (state.busy) return;
  state.busy = true;
  lock(true);
  statusText(label);
  try {
    const message = await action();
    statusText(message || '');
  } catch (e) {
    statusText(e.message);
  } finally {
    state.busy = false;
    lock(false);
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

function bubble(name, text, style = '') {
  state.record.push(name + '\n' + text);
  const card = document.createElement('aside');
  card.className = style;
  const tag = document.createElement('b');
  tag.textContent = name;
  const words = document.createElement('div');
  words.textContent = text;
  words.lang = config.languages[lang()][0];
  card.append(tag, words);
  if (style !== 'human' && text.length <= 2500) {
    const tools = document.createElement('div');
    tools.className = 'tools';
    card.append(tools);
    let player;
    button(tools, '▷ Listen', () => run('Voicing the answer…', async () => {
      if (!player) {
        const data = await request('listen', {text});
        player = new Audio('data:audio/wav;base64,' + data.audio);
        player.controls = true;
        card.append(player);
      }
      document.querySelectorAll('audio').forEach(a => a.pause());
      player.currentTime = 0;
      await player.play();
    }));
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
  card.scrollIntoView({block:'center',behavior:'smooth'});
}

function payload() {
  return {topic:el('topic').value.trim(), notes:el('notes').value.trim(), turns:state.turns};
}

function step(review=false) {
  const answer = el('answer').value.trim();
  const first = !state.turns.length;
  if (!payload().topic || (!first && !review && !answer)) return statusText('Please enter some text.');
  if (review && answer && !confirm('Review only your submitted explanations? The current draft will be skipped.')) return;
  run(review ? 'Reviewing your teaching…' : 'Kabir is thinking…', async () => {
    const next = first || review ? state.turns : [...state.turns,answer];
    const data = await request('lesson', {...payload(),turns:next,review});
    el('welcome').hidden = true;
    el('lesson').hidden = false;
    el('title').textContent = payload().topic+' · '+lang();
    if (!first && !review) bubble('You',answer,'human');
    if (review) {
      state.report = data.text;
      bubble('Teaching review',data.text,'report');
      el('teach').hidden = true;
      el('finish').hidden = false;
      el('plan').hidden = !config.planner;
      el('viva').hidden = !config.voice;
      options(el('dubLang'),lang() === 'Hinglish' ? 'Hindi' : lang(),lang() === 'English'?'Hindi':'English');
      el('meta').textContent = 'Lesson complete';
    } else {
      state.turns = [...next, data.text];
      bubble('Kabir · '+(data.focus || 'Student'),data.text);
      el('answer').value = '';
      el('assess').hidden = state.turns.length < 3;
      el('compose').hidden = state.turns.length >= 19;
      el('meta').textContent = 'Round '+Math.ceil(state.turns.length/2);
    }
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
  const oldLabel = control.textContent;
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
      control.textContent = oldLabel;
      control.classList.remove('recording');
      state.busy = false;
      lock(false);
      if (!audio.size) return statusText('No audio recorded.');
      run('Transcribing your voice…',async () => {
        const {text} = await request(id, {}, audio, language);
        const field = el(target);
        const joined = (field.value+' '+text).trim();
        field.value = joined.slice(0,field.maxLength);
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
  if (!file || file.size > 5000000) return statusText('Select a PDF, PNG or JPEG up to 5 MB.');
  if (el('notes').value && !confirm('Replace existing notes with the document text?')) return;
  run('Reading your document…', async () => {
    const data = await request('notes',{},file,el('docLang').value);
    el('notes').value = data.text;
    return data.partial ? 'Partial text only. Check the notes before starting.' : 'Check your notes before you start.';
  });
};
el('start').onsubmit = el('teach').onsubmit = e => {e.preventDefault();step();};
el('review').onclick = () => step(true);
el('reset').onclick = () => location.reload();
el('test').onclick = () => {el('exam').hidden = !el('exam').hidden; if (!el('exam').hidden) el('question').focus();};
el('ask').onclick = () => run('Kabir is taking the test…',async () => {
  const question = el('question').value.trim();
  if (!question) return 'Enter a test question.';
  const {text} = await request('exam',{...payload(),question});
  bubble('Your test',question,'human');
  bubble('Kabir · From memory',text,'exam');
  el('question').value = '';
  el('exam').hidden = true;
});
el('save').onclick = () => {
  const a = document.createElement('a');
  const blob = new Blob(['TeachBack · '+el('title').textContent+'\n\n'+state.record.join('\n\n')],{type:'text/plain;charset=utf-8'});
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
fetch('/config').then(r=>r.json()).then(data=>{
  config=data;
  options(el('lang'),null,'Hinglish');
  options(el('docLang'),null,'English');
  el('go').disabled = false;
}).catch(()=>statusText('Unable to load languages. Reopen the terminal link.'));
