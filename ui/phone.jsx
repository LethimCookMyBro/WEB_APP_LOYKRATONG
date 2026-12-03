import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Root, toast, vibrate, calmMotion, Mount, Button, TextField, Segmented, Sheet, Backdrop } from './kit.jsx';
import { Icon, Mark, Wordmark } from './icons.jsx';
import { Krathong3D } from './Krathong3D.jsx';
import {
  WISHES, getWish, UI, LANGUAGE_MODES, japaneseNameToThai, thaiNameToKatakana, katakanaReading,
} from '../public/js/language-data.js';
import { DEFAULT_COLORS } from '../lib/validate.js';
import { renderPattern } from '../public/js/pattern-view.js';
import { audio } from '../public/js/audio.js';
import { startCamera, captureFromFile } from '../public/js/capture-ui.js';
import { openWritePad } from '../public/js/write-pad.js';

const STEPS = ['name', 'wish', 'write', 'capture', 'send'];
const STEP_LABEL = ['stepName', 'stepWish', 'stepWrite', 'stepCapture', 'stepSend'];
const STORE_KEY = 'loykrathong_state_v3';
const ZONES = ['outerPetal', 'innerPetal', 'base', 'flower'];
const SWATCHES = ['#3E6B3A', '#8DAA5B', '#254039', '#E9A23B', '#D9782D', '#D98BA0', '#9E2B25', '#3E5BA9', '#EFE9DA', '#C9A55C'];
const newSendId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const preloadFloatScene = () => import('../public/js/float-scene.js');
// holds the send step's View Transition until the river's first frame is drawn (max 900ms), so the crossfade lands on water
let markRiverDrawn = null;
const riverDrawn = () => new Promise((resolve) => { markRiverDrawn = resolve; setTimeout(resolve, 900); });

/* ------------------------------------------------------------------ */
/* Saved state                                                         */
/* ------------------------------------------------------------------ */
const fresh = () => ({
  step: 'welcome', mode: null, lang: 'th', nameInput: '', nameOut: '', nameEdited: false, nameSource: '',
  wishId: null, customWish: '', capture: null,
  id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, sent: 0,
});
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && saved.mode) return { ...fresh(), ...saved };
  } catch { /* storage unavailable */ }
  return fresh();
}
const saveState = (s) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* quota / private mode */ } };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const scriptOf = (text) => (/[ぁ-ヿ一-鿿]/.test(text) ? 'ja' : 'th');
const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140;
};
function getVoices() {
  return new Promise((resolve) => {
    const v = speechSynthesis.getVoices();
    if (v.length) { resolve(v); return; }
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1200);
  });
}
async function speak(text, lang, noVoiceMsg) {
  if (!('speechSynthesis' in window) || !text) { toast(noVoiceMsg); return; }
  const voices = await getVoices();
  const voice = voices.find((v) => v.lang?.toLowerCase().startsWith(lang.slice(0, 2)));
  if (!voice) { toast(noVoiceMsg); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = 0.82;
  speechSynthesis.speak(u);
}
async function loadImage(src) {
  const img = new Image();
  img.src = src;
  try { await img.decode(); } catch { /* ignore */ }
  return img;
}

const socket = window.io ? window.io({ transports: ['websocket', 'polling'] }) : null;
document.body.classList.add('phone');

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */
function App() {
  const [state, setState] = useState(loadState);
  const resume = useRef(state.mode && state.step !== 'welcome' ? state.step : null);
  const [step, setStep] = useState('welcome');
  const [link, setLink] = useState('connecting');
  const [ceremony, setCeremony] = useState({ opened: false, opening: false });
  const [justOpened, setJustOpened] = useState(0);

  const update = useCallback((patch) => setState((s) => { const n = { ...s, ...(typeof patch === 'function' ? patch(s) : patch) }; saveState(n); return n; }), []);
  const t = useCallback((k) => UI[state.lang][k] ?? UI.th[k] ?? k, [state.lang]);
  const go = useCallback((s) => {
    const show = () => { flushSync(() => { setStep(s); update({ step: s }); }); window.scrollTo(0, 0); };
    if (!document.startViewTransition) { show(); return; }
    document.startViewTransition(() => { const ready = s === 'send' ? riverDrawn() : undefined; show(); return ready; });
  }, [update]);
  const targetScript = state.mode === LANGUAGE_MODES.TH_TO_JP ? 'ja' : 'th';

  useEffect(() => {
    document.documentElement.lang = state.lang;
    document.body.dataset.lang = state.lang;
  }, [state.lang]);
  useEffect(() => { document.body.classList.toggle('in-send', step === 'send'); }, [step]);

  useEffect(() => {
    if (!socket) return undefined;
    let known = false;
    const onConnect = () => { setLink('online'); socket.emit('join', { role: 'participant' }); };
    const onDisconnect = () => { setLink('offline'); known = false; };
    // the first state after (re)connecting is just the current state, not an
    // opening happening now — only celebrate a change we actually saw
    const onState = (s) => setCeremony((prev) => {
      if (known && !prev.opened && s.opened) setJustOpened(Date.now());
      known = true;
      return { opened: !!s.opened, opening: !!s.opening };
    });
    socket.on('connect', onConnect); socket.on('disconnect', onDisconnect); socket.on('connect_error', onDisconnect); socket.on('ceremony_state', onState);
    if (socket.connected) onConnect();
    return () => { socket.off('connect', onConnect); socket.off('disconnect', onDisconnect); socket.off('connect_error', onDisconnect); socket.off('ceremony_state', onState); };
  }, []);

  useEffect(() => {
    if (justOpened && step !== 'send') toast(t('unlocked'));
  }, [justOpened]); // eslint-disable-line react-hooks/exhaustive-deps

  const online = link === 'online';
  const ctx = { state, update, t, go, targetScript, online, link, ceremony, justOpened };
  const idx = STEPS.indexOf(step);
  const conn = (
    <span className="conn" role="status" style={link === 'connecting' ? { visibility: 'hidden' } : undefined}>
      <span className={`dot ${online ? 'on' : 'off'}`} />
      {state.mode ? t(online ? 'connOn' : 'connOff') : (online ? 'ออนไลน์ · 接続中' : 'ออฟไลน์ · 未接続')}
    </span>
  );

  if (step === 'send') return <SendView {...ctx} />;
  return (
    <>
      <Backdrop scene={step === 'welcome'} />
      <div className="app">
        {step === 'welcome' ? (
          <Welcome {...ctx} resume={resume} conn={conn} />
        ) : (
          <>
            <header className="top">
              <Wordmark size={30} />
              {conn}
            </header>
            <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={5} aria-valuenow={idx + 1} aria-label={t(STEP_LABEL[idx])}>
              <div className="progress-bar">
                {STEPS.map((s, i) => <span key={s} className={i < idx ? 'done' : i === idx ? 'now' : ''} />)}
              </div>
              <div className="progress-label"><span className="tnum">{idx + 1}/5</span><b>{t(STEP_LABEL[idx])}</b></div>
            </div>
            <main className="main" key={step}>
              {step === 'name' && <NameStep {...ctx} />}
              {step === 'wish' && <WishStep {...ctx} />}
              {step === 'write' && <WriteStep {...ctx} />}
              {step === 'capture' && <CaptureStep {...ctx} />}
            </main>
          </>
        )}
      </div>
    </>
  );
}

function ActionBar({ onBack, backLabel, primary }) {
  return (
    <div className="actionbar">
      <div className="actionbar-inner">
        {onBack && <Button size="lg" icon="chevron-left" aria-label={backLabel} onClick={onBack} />}
        {primary && (
          <Button variant="primary" size="lg" disabled={primary.disabled} onClick={primary.onClick}
            icon={primary.icon} iconEnd={primary.icon ? undefined : 'chevron-right'}>{primary.label}</Button>
        )}
      </div>
    </div>
  );
}

const StepHead = ({ title, sub }) => (
  <div className="head">
    <h1 className="title">{title}</h1>
    {sub && <p className="sub">{sub}</p>}
  </div>
);

const patternLabels = (t) => ({ play: t('patPlay'), slow: t('patSlow'), all: t('patAll') });
const Pattern = ({ text, script, t, size }) => (
  <Mount className="pattern-wrap" deps={[text, script]}
    render={(el) => { const c = renderPattern(el, { text, script, size, labels: patternLabels(t) }); return () => c?.stop?.(); }} />
);
const Tip = ({ script, t }) => <p className="tip"><Icon name="tip" size={18} />{script === 'ja' ? t('strokeTip') : t('thaiTip')}</p>;

/* ------------------------------------------------------------------ */
/* Welcome                                                             */
/* ------------------------------------------------------------------ */
function Welcome({ state, update, go, resume, t, conn }) {
  const room = (window.innerHeight - (resume.current && state.mode ? 560 : 430)) / 0.62;
  const heroSize = Math.round(Math.min(window.innerWidth * 1.3, 540, Math.max(window.innerWidth, room)));
  const pick = (mode, lang) => {
    audio.init();
    update((s) => (s.mode && s.mode !== mode ? { ...fresh(), id: s.id, mode, lang } : { mode, lang }));
    go('name');
  };
  return (
    <div className="welcome">
      <header className="top" style={{ justifyContent: 'flex-end' }}>{conn}</header>
      <section className="hero">
        <Krathong3D size={heroSize} spin={0.22} />
        <div className="hero-words">
          <h1>ลอยกระทง</h1>
          <p className="hero-ja" lang="ja">ロイクラトン</p>
          <p className="hero-tag">แลกเปลี่ยนภาษาไทย–ญี่ปุ่น<span lang="ja">タイ語と日本語の交流</span></p>
        </div>
      </section>
      {resume.current && state.mode && (
        <div className="resume">
          <div className="resume-text"><b>{t('resume')}</b><span>{state.nameOut || ' '}</span></div>
          <Button size="sm" variant="quiet" onClick={() => { resume.current = null; update(fresh()); }}>{t('restart')}</Button>
          <Button size="sm" variant="primary" onClick={() => { audio.init(); go(resume.current); }}>{t('resume')}</Button>
        </div>
      )}
      <section className="choose" aria-labelledby="choose-h">
        <p className="choose-label" id="choose-h">เลือกภาษาของคุณ<span lang="ja">言語を選ぶ</span></p>
        <div className="choices">
          <button type="button" className="choice" onClick={() => pick('TH_TO_JP', 'th')}>
            <span className="choice-glyph" aria-hidden="true">ก</span>
            <span className="row-text"><span className="lang-name">ภาษาไทย</span><span className="lang-sub">ฝึกเขียนภาษาญี่ปุ่น</span></span>
            <span className="choice-go"><Icon name="chevron-right" size={20} /></span>
          </button>
          <button type="button" className="choice" lang="ja" onClick={() => pick('JP_TO_TH', 'ja')}>
            <span className="choice-glyph ja" aria-hidden="true">あ</span>
            <span className="row-text"><span className="lang-name jp">日本語</span><span className="lang-sub jp">タイ語を書いてみる</span></span>
            <span className="choice-go"><Icon name="chevron-right" size={20} /></span>
          </button>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Name                                                                */
/* ------------------------------------------------------------------ */
function NameStep({ state, update, t, go, targetScript }) {
  const [editing, setEditing] = useState(false);
  const [kanjiError, setKanjiError] = useState(false);
  const ja = targetScript === 'ja';
  const onInput = (v) => {
    const out = state.mode === LANGUAGE_MODES.TH_TO_JP ? thaiNameToKatakana(v) : japaneseNameToThai(v);
    if (out.source === 'kanji') { setKanjiError(true); update({ nameInput: v, nameOut: '', nameEdited: false }); return; }
    setKanjiError(false);
    update({ nameInput: v, nameOut: out.text, nameSource: out.source, nameEdited: false });
  };
  const approx = state.nameSource !== 'dictionary' || state.nameEdited;
  const reading = ja && state.nameOut ? katakanaReading(state.nameOut) : [];
  return (
    <>
      <StepHead title={t('nameTitle')} sub={t('nameSub')} />
      <TextField className="name-field" label={t('nameTitle')} hideLabel value={state.nameInput} onChange={(e) => onInput(e.target.value)}
        placeholder={t('namePlaceholder')} autoComplete="off" autoCapitalize="words" spellCheck={false}
        autoFocus={!state.nameOut} enterKeyHint="next" onEnter={() => state.nameOut && go('wish')}
        msg={kanjiError ? t('kanjiError') : undefined} tone="warn" />
      {state.nameOut && (
        <section className="result" aria-live="polite">
          <div className="result-label">{t('nameResult')}</div>
          {editing ? (
            <TextField className="edit-name" label={t('nameEdit')} hideLabel value={state.nameOut} autoFocus
              onChange={(e) => update({ nameOut: e.target.value.slice(0, 40), nameEdited: true })} onEnter={() => setEditing(false)} />
          ) : (
            <div className={`bigname ${targetScript}`}>{state.nameOut}</div>
          )}
          {reading.length > 0 && (
            <div className="mora-row">{reading.map((u, i) => <span className="mora" key={i}><b>{u.kana}</b><span>{u.romaji}</span></span>)}</div>
          )}
          <div className="result-actions">
            <Button size="sm" icon="sound" onClick={() => speak(state.nameOut, ja ? 'ja-JP' : 'th-TH', t('noVoice'))}>{t('listen')}</Button>
            <Button size="sm" variant={editing ? 'primary' : undefined} icon={editing ? 'check' : 'pencil'} onClick={() => setEditing((e) => !e)}>
              {editing ? t('done') : (approx ? t('nameApprox') : t('nameEdit'))}
            </Button>
          </div>
          <div className="practice">
            <div className="practice-label"><Icon name="write" size={18} />{t('practice')}</div>
            <Pattern text={state.nameOut} script={targetScript} t={t} />
          </div>
        </section>
      )}
      <ActionBar onBack={() => go('welcome')} backLabel={t('back')}
        primary={{ label: t('next'), disabled: !state.nameOut.trim(), onClick: () => go('wish') }} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Wish                                                                */
/* ------------------------------------------------------------------ */
function wishTexts(w, state, targetScript, t) {
  if (!w) return { target: state.customWish, native: '', reading: '', kana: '', cat: t('customCat'), script: scriptOf(state.customWish) };
  const ja = targetScript === 'ja';
  return {
    target: ja ? w.ja : w.th, native: ja ? w.th : w.ja, reading: ja ? w.romaji : w.thPhonetic,
    kana: ja ? w.jaKana : '', cat: w.category[state.lang], script: targetScript,
  };
}

function WishStep({ state, update, t, go, targetScript }) {
  const [lesson, setLesson] = useState(null);
  const [customOpen, setCustomOpen] = useState(false);
  const customOn = state.wishId === 'custom';
  return (
    <>
      <StepHead title={t('wishTitle')} sub={t('wishSub')} />
      <div className="rows">
        {WISHES.map((w, i) => {
          const x = wishTexts(w, state, targetScript, t);
          const on = state.wishId === w.id;
          return (
            <button type="button" key={w.id} className={`row wish ${on ? 'on' : ''}`} style={{ '--n': i }}
              aria-current={on || undefined} onClick={() => setLesson(w)}>
              <Icon name={w.id} />
              <span className="row-text">
                <span className={`wish-target ${x.script}`} lang={x.script}>{x.target}</span>
                <span className="wish-native">{x.native}</span>
              </span>
              <span className="wish-mark"><Icon name={on ? 'check' : 'chevron-right'} size={18} /></span>
            </button>
          );
        })}
        <button type="button" className={`row wish wish-custom ${customOn ? 'on' : ''}`} style={{ '--n': WISHES.length }}
          aria-current={customOn || undefined} onClick={() => setCustomOpen(true)}>
          <Icon name="custom" />
          <span className="row-text">
            <span className={`wish-target ${customOn && state.customWish ? scriptOf(state.customWish) : ''}`}>
              {customOn && state.customWish ? state.customWish : t('customCardHint')}
            </span>
            <span className="wish-native">{t('customCat')}</span>
          </span>
          <span className="wish-mark"><Icon name={customOn ? 'check' : 'chevron-right'} size={18} /></span>
        </button>
      </div>
      <WishLessonSheet wish={lesson} onClose={() => setLesson(null)} state={state} t={t} targetScript={targetScript}
        onChoose={(w) => { update({ wishId: w.id }); setLesson(null); vibrate(15); }} />
      <CustomWishSheet open={customOpen} onClose={() => setCustomOpen(false)} state={state} t={t}
        onChoose={(text) => { update({ customWish: text, wishId: 'custom' }); setCustomOpen(false); vibrate(15); }} />
      <ActionBar onBack={() => go('name')} backLabel={t('back')}
        primary={{ label: t('next'), disabled: !state.wishId, onClick: () => go('write') }} />
    </>
  );
}

export function WishLessonSheet({ wish, onClose, onChoose, state, t, targetScript }) {
  const [kana, setKana] = useState('kanji');
  const [shown, setShown] = useState(wish);
  useEffect(() => { if (wish) { setShown(wish); setKana('kanji'); } }, [wish]);
  const w = shown || WISHES[0];
  const x = wishTexts(w, state, targetScript, t);
  const ja = targetScript === 'ja';
  const text = ja ? (kana === 'kana' ? w.jaKana : w.ja) : w.th;
  const close = () => { window.speechSynthesis?.cancel?.(); onClose(); };
  return (
    <Sheet open={!!wish} onClose={close} label={x.target} closeLabel={t('padClose')}
      footer={onChoose && <Button variant="primary" size="lg" block icon="check" onClick={() => onChoose(w)}>{t('chooseThis')}</Button>}>
      <div className="lesson">
        <div className={`lesson-target ${x.script}`} lang={x.script}>{x.target}</div>
        {x.kana && <div className="lesson-kana">{x.kana}</div>}
        <div className="lesson-read">{x.reading}</div>
        <div className="lesson-mean">{t('meaning')} · {x.native}</div>
        <div className="lesson-tools">
          <Button size="sm" icon="sound" onClick={() => speak(ja ? w.ja : w.th, ja ? 'ja-JP' : 'th-TH', t('noVoice'))}>{t('listen')}</Button>
          {ja && (
            <Segmented label={t('kanjiMode')} value={kana} onChange={setKana}
              options={[{ value: 'kanji', label: t('kanjiMode') }, { value: 'kana', label: t('kanaMode') }]} />
          )}
        </div>
        <div className="lesson-pattern">
          <Pattern text={text} script={targetScript} t={t} />
          <Tip script={targetScript} t={t} />
        </div>
      </div>
    </Sheet>
  );
}

function CustomWishSheet({ open, onClose, onChoose, state, t }) {
  const [text, setText] = useState(state.customWish);
  useEffect(() => { if (open) setText(state.customWish); }, [open]);
  const clean = text.replace(/\s+/g, ' ').trim();
  const [preview, setPreview] = useState(clean);
  useEffect(() => { const id = setTimeout(() => setPreview(clean), 450); return () => clearTimeout(id); }, [clean]);
  return (
    <Sheet open={open} onClose={onClose} label={t('customTitle')} closeLabel={t('padClose')}
      footer={<Button variant="primary" size="lg" block icon="check" disabled={!clean} onClick={() => onChoose(clean.slice(0, 60))}>{t('customUse')}</Button>}>
      <div className="custom-form">
        <h2>{t('customTitle')}</h2>
        <TextField multiline rows={2} label={t('customTitle')} hideLabel value={text} onChange={(e) => setText(e.target.value.slice(0, 60))}
          placeholder={t('customPlaceholder')} autoFocus />
        <div className="count tnum">{[...clean].length}/60</div>
        <p className="note"><Icon name="info" size={18} />{t('customNote')}</p>
        {preview && <Pattern text={preview} script={scriptOf(preview)} t={t} />}
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Write                                                               */
/* ------------------------------------------------------------------ */
function useOpenPad({ state, update, t, go, targetScript }) {
  return useCallback(() => {
    const w = state.wishId === 'custom' ? null : getWish(state.wishId);
    const x = wishTexts(w, state, targetScript, t);
    openWritePad({
      lines: [
        { key: 'name', label: t('writeYourName'), text: state.nameOut, script: targetScript },
        { key: 'wish', label: t('writeYourWish'), text: x.target, script: x.script },
      ],
      s: {
        title: t('drawTitle'), how: t('howToWrite'), slow: t('patSlow'), guide: t('padGuide'), undo: t('padUndo'),
        clear: t('clear'), prev: t('back'), next: t('next'), done: t('done'), strokeTip: t('strokeTip'),
        thaiTip: t('thaiTip'), empty: t('padEmpty'), close: t('padClose'),
      },
      toast, vibrate,
      onDone(dataURL) {
        update((s) => ({ capture: { dataURL, colors: { ...(s.capture?.colors || DEFAULT_COLORS) }, found: null, inkRatio: undefined, source: 'draw' } }));
        go('capture');
      },
    });
  }, [state, update, t, go, targetScript]);
}

function WriteStep(ctx) {
  const { state, t, go, targetScript } = ctx;
  const w = state.wishId === 'custom' ? null : getWish(state.wishId);
  const x = wishTexts(w, state, targetScript, t);
  const [nameLesson, setNameLesson] = useState(false);
  const [wishLesson, setWishLesson] = useState(false);
  const openPad = useOpenPad(ctx);
  const has = !!state.capture;
  return (
    <>
      <StepHead title={t('writeTitle')} sub={t('writeSub')} />
      <div className="paper">
        <span className="paper-label">{t('writeYourName')}</span>
        <div className={`paper-name ${targetScript}`}>{state.nameOut}</div>
        <span className="paper-label">{t('writeYourWish')}</span>
        <div className={`paper-wish ${x.script}`} lang={x.script}>{x.target}</div>
      </div>
      <div className="paper-how">
        <Button size="sm" variant="quiet" icon="play" onClick={() => setNameLesson(true)}>{t('howToWrite')} · {t('writeYourName')}</Button>
        <Button size="sm" variant="quiet" icon="play" onClick={() => setWishLesson(true)}>{t('howToWrite')} · {t('writeYourWish')}</Button>
      </div>
      <div className="rows ways">
        {has && (
          <button type="button" className="row" onClick={openPad}>
            <Icon name="phone" />
            <span className="row-text"><span className="way-name">{t('wayScreen')}</span><span className="way-sub">{t('wayScreenSub')}</span></span>
            <Icon name="chevron-right" className="row-go" />
          </button>
        )}
        <button type="button" className="row" onClick={() => go('capture')}>
          <Icon name="paper" />
          <span className="row-text"><span className="way-name">{t('wayPaper')}</span><span className="way-sub">{t('wayPaperSub')}</span></span>
          <Icon name="chevron-right" className="row-go" />
        </button>
      </div>
      <PatternSheet open={nameLesson} onClose={() => setNameLesson(false)} text={state.nameOut} script={targetScript} t={t} />
      {w
        ? <WishLessonSheet wish={wishLesson ? w : null} onClose={() => setWishLesson(false)} state={state} t={t} targetScript={targetScript} />
        : <PatternSheet open={wishLesson} onClose={() => setWishLesson(false)} text={x.target} script={x.script} t={t} />}
      <ActionBar onBack={() => go('wish')} backLabel={t('back')}
        primary={has
          ? { label: t('next'), onClick: () => go('capture') }
          : { label: t('wayScreen'), icon: 'write', onClick: openPad }} />
    </>
  );
}

function PatternSheet({ open, onClose, text, script, t }) {
  return (
    <Sheet open={open} onClose={onClose} label={text} closeLabel={t('padClose')}>
      <div className="lesson">
        <div className={`lesson-target ${script}`} lang={script}>{text}</div>
        <div className="lesson-pattern">
          <Pattern text={text} script={script} t={t} size="lg" />
          <Tip script={script} t={t} />
        </div>
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Capture / check                                                     */
/* ------------------------------------------------------------------ */
const PAPER_ART = (
  <svg viewBox="0 0 220 150" aria-hidden="true" className="cap-art">
    <g transform="rotate(-5 110 75)">
      <rect x="62" y="14" width="96" height="124" rx="2" fill="#F7F1E3" />
      <g stroke="#1E1A15" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M82 50c7-9 13 8 20 0s11 8 18 0 9 6 14 0" /><path d="M80 76c9-7 15 7 24 0s15 7 26 0" /><path d="M84 98c7-6 13 6 20 0" />
      </g>
    </g>
    <g stroke="#D4B477" strokeWidth="1.5" fill="none" strokeLinecap="round">
      <path d="M48 20v-10h12" /><path d="M172 20v-10h-12" /><path d="M48 130v10h12" /><path d="M172 130v10h-12" />
    </g>
  </svg>
);

function CaptureStep(ctx) {
  const { state, update, t, go } = ctx;
  const fileRef = useRef(null);
  const openPad = useOpenPad(ctx);
  const [zone, setZone] = useState('outerPetal');
  const [glow, setGlow] = useState(null);
  const glowTimer = useRef(0);
  const swatchRef = useRef(null);
  useEffect(() => () => clearTimeout(glowTimer.current), []);
  useEffect(() => { preloadFloatScene(); }, []);
  const c = state.capture;
  const captureOpts = () => ({
    strings: {
      captureHint: t('captureHint'), shoot: t('shoot'), cameraDenied: t('cameraDenied'), adjustTitle: t('adjustTitle'),
      autoFound: t('autoFound'), autoNotFound: t('autoNotFound'), retake: t('retake'), useThis: t('useThis'),
      processing: t('processing'), error: t('sendError'), close: t('padClose'), upload: t('upload'),
    },
    defaults: state.capture?.colors || DEFAULT_COLORS,
    onResult: (r) => { update({ capture: { dataURL: r.dataURL, colors: r.colors, found: r.found, inkRatio: r.inkRatio, source: r.source } }); vibrate(20); },
    toast, vibrate,
  });
  const openCamera = () => startCamera(captureOpts());
  const onFile = (e) => { const f = e.target.files?.[0]; if (f) captureFromFile(f, captureOpts()); e.target.value = ''; };
  const flash = (z) => {
    setGlow(z);
    clearTimeout(glowTimer.current);
    glowTimer.current = setTimeout(() => setGlow(null), 1400);
  };
  const pickZone = (z) => {
    setZone(z); flash(z);
    swatchRef.current?.scrollIntoView({ block: 'nearest', behavior: calmMotion() ? 'auto' : 'smooth' });
  };
  const setColor = (v) => {
    update((s) => ({ capture: { ...s.capture, colors: { ...s.capture.colors, [zone]: v.toUpperCase() } } }));
    flash(zone);
  };
  const hiddenFile = <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />;

  if (!c) {
    return (
      <>
        <StepHead title={t('captureTitle')} sub={t('captureSub')} />
        {PAPER_ART}
        <ul className="tips-list">
          {t('tips').map((x, i) => <li key={x}><Icon name={['sun', 'scan', 'paper'][i]} />{x}</li>)}
        </ul>
        <div className="cap-alt">
          <Button icon="image" onClick={() => fileRef.current?.click()}>{t('upload')}</Button>
          <Button variant="quiet" icon="write" onClick={openPad}>{t('drawInstead')}</Button>
        </div>
        {hiddenFile}
        <ActionBar onBack={() => go('write')} backLabel={t('back')} primary={{ label: t('openCamera'), icon: 'camera', onClick: openCamera }} />
      </>
    );
  }
  const current = c.colors[zone].toUpperCase();
  return (
    <>
      <StepHead title={t('resultTitle')} />
      <div className="preview">
        <div className="note-card"><img alt={t('resultTitle')} src={c.dataURL} /></div>
        <div className="note-stem" />
        <Krathong3D colors={c.colors} highlight={glow} size={Math.round(Math.min(340, window.innerWidth * 0.86, Math.max(180, window.innerHeight - 620)))} spin={0.4} />
      </div>
      {c.inkRatio !== undefined && c.inkRatio < 0.002 && <p className="faint"><Icon name="alert" size={18} />{t('faintInk')}</p>}
      <section className="colour" aria-labelledby="colour-h">
        <h2 className="colour-title" id="colour-h">{t('paletteHint')}</h2>
        <Segmented className="zones" label={t('paletteHint')} value={zone} onChange={pickZone}
          options={ZONES.map((z) => ({ value: z, label: <><span className="zdot" style={{ background: c.colors[z] }} /><span className="zname">{t('zone')[z]}</span></> }))} />
        <div className="swatches" ref={swatchRef} role="radiogroup" aria-label={t('zone')[zone]}>
          {SWATCHES.map((sw) => (
            <button key={sw} type="button" role="radio" aria-checked={current === sw} aria-label={sw}
              className={`swatch ${isDark(sw) ? 'dark' : ''}`} style={{ background: sw }} onClick={() => { setColor(sw); vibrate(8); }}>
              {current === sw && <Icon name="check" size={18} />}
            </button>
          ))}
          <label className={`swatch swatch-custom ${SWATCHES.includes(current) || isDark(current) ? 'dark' : ''}`} aria-checked={!SWATCHES.includes(current)}
            style={SWATCHES.includes(current) ? undefined : { background: current }}>
            <Icon name={SWATCHES.includes(current) ? 'custom' : 'check'} size={18} />
            <input type="color" aria-label={t('customColor')} value={current.toLowerCase()} onChange={(e) => setColor(e.target.value)} />
          </label>
        </div>
      </section>
      <div className="check-alt">
        <Button size="sm" variant="quiet" icon="camera" onClick={openCamera}>{t('retake')}</Button>
        <Button size="sm" variant="quiet" icon="write" onClick={openPad}>{t('drawInstead')}</Button>
      </div>
      {hiddenFile}
      <ActionBar onBack={() => go('write')} backLabel={t('back')}
        primary={{ label: t('sendTitle'), icon: 'arrow-up', onClick: () => go('send') }} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Send: the 3D river on the phone                                     */
/* ------------------------------------------------------------------ */
function SendView({ state, update, t, go, ceremony, justOpened, online, link }) {
  const viewRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [phase, setPhase] = useState('ready'); // ready | flying | sent
  const [scene, setScene] = useState('loading'); // loading | ok | none
  const [burst, setBurst] = useState(0);
  const sending = useRef(false);
  const pendingSendId = useRef(newSendId());
  const ceremonyRef = useRef(ceremony); ceremonyRef.current = ceremony;
  const c = state.capture;

  const payload = useMemo(() => c && ({
    id: state.id, languageMode: state.mode,
    selectedWishId: state.wishId === 'custom' ? null : state.wishId,
    customWish: state.wishId === 'custom' ? state.customWish : '',
    colors: c.colors, handwritingImageBase64: c.dataURL, displayName: state.nameOut, displayNameOriginal: state.nameInput,
  }), [state, c]);
  const payloadRef = useRef(payload); payloadRef.current = payload;

  const resetItem = useCallback(async () => {
    const fs = sceneRef.current; if (!fs || !c) return;
    const img = await loadImage(c.dataURL);
    fs.setKrathong({ colors: c.colors, signImage: img });
    fs.setLocked(!ceremonyRef.current.opened);
  }, [c]);

  const send = useCallback(() => {
    if (sending.current) return;
    if (!socket?.connected) { toast(t('offline'), 'err'); setPhase('ready'); resetItem(); return; }
    sending.current = true;
    socket.timeout(10000).emit('spawn_krathong', { ...payloadRef.current, sendId: pendingSendId.current }, (err, res) => {
      sending.current = false;
      if (err || !res?.ok) {
        const code = res?.error;
        toast(`${t('sendError')}${code === 'too_fast' ? ` · ${t('tooFast')}` : ''}`, 'err');
        setPhase('ready'); resetItem();
        return;
      }
      pendingSendId.current = newSendId();
      update((s) => ({ sent: s.sent + 1 }));
      setPhase('sent');
      audio.chime();
    });
  }, [t, update, resetItem]);
  const sendRef = useRef(send); sendRef.current = send;

  useEffect(() => {
    if (!c) { go('capture'); return undefined; }
    let dead = false;
    const settle = (s) => { flushSync(() => setScene(s)); markRiverDrawn?.(); markRiverDrawn = null; };
    (async () => {
      try {
        const { hasWebGL } = await import('../public/js/scene-env.js');
        if (!hasWebGL()) throw new Error('no webgl');
        const { createFloatScene } = await preloadFloatScene();
        const img = await loadImage(c.dataURL);
        if (dead) return;
        const fs = await createFloatScene(canvasRef.current, {
          colors: c.colors, signImage: img, locked: !ceremonyRef.current.opened, opened: ceremonyRef.current.opened,
          gestureElement: viewRef.current, labelContainer: viewRef.current, signName: state.nameOut,
          onLockedAttempt: () => { toast(t('waiting')); vibrate(40); },
          onLaunch: () => { setPhase('flying'); audio.swoosh(); vibrate(25); },
          onExit: () => sendRef.current(),
        });
        if (dead) { fs.destroy(); return; }
        sceneRef.current = fs;
        settle('ok');
      } catch (e) {
        console.warn(e);
        if (!dead) settle('none');
      }
    })();
    return () => { dead = true; sceneRef.current?.destroy?.(); sceneRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { sceneRef.current?.setLocked(!ceremony.opened); }, [ceremony.opened, scene]);
  useEffect(() => {
    if (!justOpened || !sceneRef.current) return;
    setBurst(Date.now());
    sceneRef.current.celebrate();
    toast(t('unlocked'));
    vibrate([30, 60, 30]);
    audio.chime();
  }, [justOpened]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!c) return null;
  let bottom;
  if (phase === 'sent') {
    bottom = (
      <div className="sent" role="status">
        <Mark size={44} />
        <h2>{t('sent')}</h2>
        <p>{t('sentSub')}</p>
        <Button variant="primary" size="lg" block icon="restart" onClick={() => { setPhase('ready'); resetItem(); }}>{t('again')}</Button>
        <Button variant="quiet" block onClick={() => go('capture')}>{t('edit')}</Button>
      </div>
    );
  } else if (phase === 'flying') {
    bottom = <div className="status-line" role="status"><span className="spin" />{t('sending')}</div>;
  } else if (!ceremony.opened) {
    bottom = (
      <div className="status-line" role="status">
        <Icon name="lock" />
        <span>{t('waiting')}<small>{t('waitingSub')}</small></span>
      </div>
    );
  } else if (scene === 'none') {
    bottom = <Button variant="primary" size="lg" icon="arrow-up" onClick={send} style={{ pointerEvents: 'auto' }}>{t('tapToSend')}</Button>;
  } else if (scene === 'ok') {
    bottom = (
      <div className="swipe">
        <Icon name="arrow-up" size={30} /><Icon name="arrow-up" size={30} />
        <span>{t('swipe')}</span>
      </div>
    );
  }
  return (
    <div className={`float-view ${scene === 'ok' ? 'is-live' : ''}`} ref={viewRef}>
      {scene !== 'none' && <canvas className="three" ref={canvasRef} />}
      {burst > 0 && <div className="unlock-burst" key={burst} />}
      <div className="float-ui">
        <div className="float-top">
          <Button size="sm" icon="chevron-left" onClick={() => go('capture')}>{t('edit')}</Button>
          <span className="float-chip" role="status" style={link === 'connecting' ? { visibility: 'hidden' } : undefined}><span className={`dot ${online ? 'on' : 'off'}`} />{t(online ? 'connOn' : 'connOff')}</span>
        </div>
        {scene === 'none' && (
          <div className="nowebgl">
            <img src={c.dataURL} alt="" />
            <p>{t('noWebgl')}</p>
          </div>
        )}
        <div className="float-bottom">{bottom}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
createRoot(document.getElementById('app')).render(<Root><App /></Root>);
