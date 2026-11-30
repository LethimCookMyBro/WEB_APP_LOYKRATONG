// Participant phone app — React + Astryx.
// language → name → wish → write (on screen, or on paper + photo) → check &
// colours → swipe up to float. Same socket events and saved state as before.
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Banner } from '@astryxdesign/core/Banner';
import { Badge } from '@astryxdesign/core/Badge';
import { Spinner } from '@astryxdesign/core/Spinner';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Icon } from '@astryxdesign/core/Icon';
import {
  Camera, ImageUp, PenLine, FileText, Volume2, Pencil, ChevronRight, ChevronLeft, Lock, Sparkles,
  RotateCcw, Check, Lightbulb, Smartphone, Sun, ScanLine, Feather,
} from 'lucide-react';

import { Root, toast, vibrate, Mount, LotusLogo } from './kit.jsx';
import {
  WISHES, getWish, UI, LANGUAGE_MODES, japaneseNameToThai, thaiNameToKatakana, katakanaReading,
} from '../public/js/language-data.js';
import { renderPattern } from '../public/js/pattern-view.js';
import { audio } from '../public/js/audio.js';
import { startCamera, captureFromFile } from '../public/js/capture-ui.js';
import { openWritePad } from '../public/js/write-pad.js';

const DEFAULT_COLORS = { base: '#2E7D32', innerPetal: '#FF8F00', outerPetal: '#D84315', flower: '#FDD835' };
const STEPS = ['name', 'wish', 'write', 'capture', 'send'];
const STORE_KEY = 'loykrathong_state_v3';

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

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */
function App() {
  const [state, setState] = useState(loadState);
  const resume = useRef(state.mode && state.step !== 'welcome' ? state.step : null);
  const [step, setStep] = useState('welcome');
  const [online, setOnline] = useState(false);
  const [ceremony, setCeremony] = useState({ opened: false, opening: false });
  const [justOpened, setJustOpened] = useState(0);

  const update = useCallback((patch) => setState((s) => { const n = { ...s, ...(typeof patch === 'function' ? patch(s) : patch) }; saveState(n); return n; }), []);
  const t = useCallback((k) => UI[state.lang][k] ?? UI.th[k] ?? k, [state.lang]);
  const go = useCallback((s) => { setStep(s); update({ step: s }); window.scrollTo(0, 0); }, [update]);
  const targetScript = state.mode === LANGUAGE_MODES.TH_TO_JP ? 'ja' : 'th';

  useEffect(() => {
    document.documentElement.lang = state.lang;
    document.body.dataset.lang = state.lang;
  }, [state.lang]);

  useEffect(() => {
    if (!socket) return undefined;
    let known = false;
    const onConnect = () => { setOnline(true); socket.emit('join', { role: 'participant' }); };
    const onDisconnect = () => { setOnline(false); known = false; };
    // the first state after (re)connecting is just the current state, not an
    // opening happening now — only celebrate a change we actually saw
    const onState = (s) => setCeremony((prev) => {
      if (known && !prev.opened && s.opened) setJustOpened(Date.now());
      known = true;
      return { opened: !!s.opened, opening: !!s.opening };
    });
    socket.on('connect', onConnect); socket.on('disconnect', onDisconnect); socket.on('ceremony_state', onState);
    if (socket.connected) onConnect();
    return () => { socket.off('connect', onConnect); socket.off('disconnect', onDisconnect); socket.off('ceremony_state', onState); };
  }, []);

  useEffect(() => {
    if (justOpened && step !== 'send') toast(`✨ ${t('unlocked')}`);
  }, [justOpened]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = { state, update, t, go, targetScript, online, ceremony, justOpened };
  const idx = STEPS.indexOf(step);

  if (step === 'send') return <SendView {...ctx} />;
  return (
    <div className="lk-app">
      <div className="sky-bg" aria-hidden="true"><div className="moon" /></div>
      <header className="lk-top">
        <HStack gap={2} align="center">
          <LotusLogo />
          <Text weight="semibold" size="lg">{state.mode ? t('appTitle') : 'ลอยกระทง 3 มิติ'}</Text>
        </HStack>
        <span className="lk-conn" title={t(online ? 'connOn' : 'connOff')} role="status" aria-label={t(online ? 'connOn' : 'connOff')}>
          <StatusDot variant={online ? 'success' : 'error'} />
        </span>
      </header>
      {idx >= 0 && (
        <div className="lk-progress">
          <ProgressBar label={t(['stepName', 'stepWish', 'stepWrite', 'stepCapture', 'stepSend'][idx])} value={idx + 1} max={5} isLabelHidden />
          <HStack gap={1} align="center" className="lk-progress-label">
            <Badge variant="neutral" label={`${idx + 1}/5`} />
            <Text type="supporting" color="secondary">{t(['stepName', 'stepWish', 'stepWrite', 'stepCapture', 'stepSend'][idx])}</Text>
          </HStack>
        </div>
      )}
      <main className="lk-main" key={step}>
        {step === 'welcome' && <Welcome {...ctx} resume={resume} />}
        {step === 'name' && <NameStep {...ctx} />}
        {step === 'wish' && <WishStep {...ctx} />}
        {step === 'write' && <WriteStep {...ctx} />}
        {step === 'capture' && <CaptureStep {...ctx} />}
      </main>
    </div>
  );
}

/* ---------- bottom action bar ---------- */
function ActionBar({ onBack, backLabel, primary }) {
  return (
    <div className="lk-actionbar">
      <div className="lk-actionbar-inner">
        {onBack && <IconButton label={backLabel} icon={<ChevronLeft size={22} />} size="lg" variant="secondary" onClick={onBack} />}
        {primary && (
          <Button label={primary.label} variant="primary" size="lg" width="100%" isDisabled={primary.disabled} onClick={primary.onClick}
            endContent={<Icon icon={ChevronRight} />} />
        )}
      </div>
    </div>
  );
}

const StepHead = ({ title, sub }) => (
  <VStack gap={1} className="lk-head">
    <Heading level={1}>{title}</Heading>
    {sub && <Text color="secondary">{sub}</Text>}
  </VStack>
);

/* ------------------------------------------------------------------ */
/* Welcome                                                             */
/* ------------------------------------------------------------------ */
const ART_KRATHONG = (
  <svg viewBox="0 0 120 90" aria-hidden="true" className="lk-hero-art">
    <defs>
      <linearGradient id="ak" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffd0dc" /><stop offset="1" stopColor="#ff7d9f" /></linearGradient>
      <radialGradient id="af"><stop offset="0" stopColor="#fff6d0" /><stop offset=".5" stopColor="#ffc35c" stopOpacity=".7" /><stop offset="1" stopColor="#ff9a3c" stopOpacity="0" /></radialGradient>
    </defs>
    <ellipse cx="60" cy="80" rx="46" ry="6" fill="#ffc35c" opacity=".18" />
    <circle cx="60" cy="26" r="16" fill="url(#af)" /><path d="M60 13c3 5 4 9 0 15c-4-6-3-10 0-15z" fill="#fff4c9" /><rect x="58" y="27" width="4" height="22" rx="1.5" fill="#fff8ec" />
    <path d="M14 66c14 6 78 6 92 0c-5 11-25 16-46 16S19 77 14 66z" fill="#3b9a5a" />
    {[-36, -18, 0, 18, 36].map((dx) => <path key={dx} d={`M${60 + dx} 44c8 8 9 16 5 24h-10c-4-8-3-16 5-24z`} fill="url(#ak)" />)}
  </svg>
);

function Welcome({ state, update, go, resume, t }) {
  const pick = (mode, lang) => {
    audio.init();
    update((s) => (s.mode && s.mode !== mode ? { ...fresh(), id: s.id, mode, lang } : { mode, lang }));
    go('name');
  };
  return (
    <VStack gap={5} className="lk-welcome">
      <VStack gap={1} align="center">
        <div className="lk-hero">{ART_KRATHONG}</div>
        <Heading level={1} type="display-2" justify="center">ลอยกระทง 3 มิติ</Heading>
        <Text size="lg" color="accent" justify="center" display="block">3Dロイクラトン</Text>
        <Text color="secondary" justify="center" display="block">แลกเปลี่ยนภาษาไทย–ญี่ปุ่น · タイ語と日本語の交流</Text>
      </VStack>
      {resume.current && state.mode && (
        <Banner status="info" title={t('resume')} description={state.nameOut || ''} collapsible={false}
          endContent={(
            <HStack gap={1}>
              <Button label={t('restart')} variant="ghost" size="sm" onClick={() => { resume.current = null; update(fresh()); }} />
              <Button label={t('resume')} variant="primary" size="sm" onClick={() => { audio.init(); go(resume.current); }} />
            </HStack>
          )} />
      )}
      <VStack gap={3}>
        <Text type="label" color="secondary" justify="center" display="block">เลือกภาษาของคุณ · 言語を選ぶ</Text>
        <ClickableCard label="ภาษาไทย — ฝึกเขียนภาษาญี่ปุ่น" onClick={() => pick('TH_TO_JP', 'th')} elevation="low" padding={4}>
          <HStack gap={3} align="center">
            <span className="lk-flag" aria-hidden="true">🇹🇭</span>
            <VStack gap={0.5} className="lk-grow">
              <Text weight="semibold" size="xl">ภาษาไทย</Text>
              <Text color="secondary">ฝึกเขียนภาษาญี่ปุ่น</Text>
            </VStack>
            <Icon icon={ChevronRight} color="accent" />
          </HStack>
        </ClickableCard>
        <ClickableCard label="日本語 — タイ語を書いてみる" onClick={() => pick('JP_TO_TH', 'ja')} elevation="low" padding={4}>
          <HStack gap={3} align="center">
            <span className="lk-flag" aria-hidden="true">🇯🇵</span>
            <VStack gap={0.5} className="lk-grow">
              <Text weight="semibold" size="xl">日本語</Text>
              <Text color="secondary">タイ語を書いてみる</Text>
            </VStack>
            <Icon icon={ChevronRight} color="accent" />
          </HStack>
        </ClickableCard>
      </VStack>
    </VStack>
  );
}

/* ------------------------------------------------------------------ */
/* Name                                                                */
/* ------------------------------------------------------------------ */
const patternLabels = (t) => ({ play: t('patPlay'), slow: t('patSlow'), all: t('patAll') });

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
      <VStack gap={4}>
        <StepHead title={t('nameTitle')} sub={t('nameSub')} />
        <TextInput label={t('nameTitle')} isLabelHidden size="lg" value={state.nameInput} onChange={onInput}
          placeholder={t('namePlaceholder')} autoComplete="off" autoCapitalize="words" hasSpellCheck={false}
          hasAutoFocus={!state.nameOut} enterKeyHint="next" onEnter={() => state.nameOut && go('wish')}
          status={kanjiError ? { type: 'warning', message: t('kanjiError') } : undefined} />
        {state.nameOut && (
          <Card elevation="low" padding={5}>
            <VStack gap={3} align="center">
              <Text type="label" color="secondary">{t('nameResult')}</Text>
              {editing ? (
                <TextInput label={t('nameEdit')} isLabelHidden size="lg" value={state.nameOut} hasAutoFocus
                  onChange={(v) => update({ nameOut: v.slice(0, 40), nameEdited: true })}
                  onEnter={() => setEditing(false)} width="100%" />
              ) : (
                <div className={`lk-bigname ${targetScript}`}>{state.nameOut}</div>
              )}
              {reading.length > 0 && (
                <HStack gap={1} wrap="wrap" justify="center">
                  {reading.map((u, i) => <span className="lk-mora" key={i}><b>{u.kana}</b><span>{u.romaji}</span></span>)}
                </HStack>
              )}
              <HStack gap={2} justify="center" wrap="wrap">
                <Button label={t('listen')} icon={<Icon icon={Volume2} />} onClick={() => speak(state.nameOut, ja ? 'ja-JP' : 'th-TH', t('noVoice'))} />
                <Button label={editing ? t('done') : (approx ? t('nameApprox') : t('nameEdit'))} icon={<Icon icon={editing ? Check : Pencil} />}
                  variant={editing ? 'primary' : 'secondary'} onClick={() => setEditing((e) => !e)} />
              </HStack>
              <div className="lk-divider" />
              <Text type="label" color="accent">✍️ {t('practice')}</Text>
              <Mount className="lk-pattern" deps={[state.nameOut, targetScript]}
                render={(el) => { const c = renderPattern(el, { text: state.nameOut, script: targetScript, labels: patternLabels(t) }); return () => c?.stop?.(); }} />
            </VStack>
          </Card>
        )}
      </VStack>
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
  return (
    <>
      <VStack gap={4}>
        <StepHead title={t('wishTitle')} sub={t('wishSub')} />
        <VStack gap={2}>
          {WISHES.map((w) => {
            const x = wishTexts(w, state, targetScript, t);
            const on = state.wishId === w.id;
            return (
              <ClickableCard key={w.id} label={x.target} onClick={() => setLesson(w)} padding={3} className={on ? 'lk-selected' : ''}>
                <HStack gap={3} align="center">
                  <span className="lk-emoji" aria-hidden="true">{w.icon}</span>
                  <VStack gap={0.5} className="lk-grow">
                    <span className={`lk-wish-target ${x.script}`}>{x.target}</span>
                    <Text type="supporting" color="secondary">{x.native}</Text>
                  </VStack>
                  {on ? <span className="lk-check"><Check size={16} /></span> : <Icon icon={ChevronRight} color="secondary" />}
                </HStack>
              </ClickableCard>
            );
          })}
          <ClickableCard label={t('customCardHint')} onClick={() => setCustomOpen(true)} padding={3}
            className={`lk-custom ${state.wishId === 'custom' ? 'lk-selected' : ''}`}>
            <HStack gap={3} align="center">
              <span className="lk-emoji" aria-hidden="true"><Feather size={20} /></span>
              <VStack gap={0.5} className="lk-grow">
                <span className={`lk-wish-target ${state.wishId === 'custom' ? scriptOf(state.customWish) : ''}`}>
                  {state.wishId === 'custom' && state.customWish ? state.customWish : t('customCardHint')}
                </span>
                <Text type="supporting" color="secondary">{t('customCat')}</Text>
              </VStack>
              {state.wishId === 'custom' ? <span className="lk-check"><Check size={16} /></span> : <Icon icon={ChevronRight} color="secondary" />}
            </HStack>
          </ClickableCard>
        </VStack>
      </VStack>
      <WishLessonSheet wish={lesson} onClose={() => setLesson(null)} state={state} t={t} targetScript={targetScript}
        onChoose={(w) => { update({ wishId: w.id }); setLesson(null); vibrate(15); }} />
      <CustomWishSheet isOpen={customOpen} onClose={() => setCustomOpen(false)} state={state} t={t}
        onChoose={(text) => { update({ customWish: text, wishId: 'custom' }); setCustomOpen(false); vibrate(15); }} />
      <ActionBar onBack={() => go('name')} backLabel={t('back')}
        primary={{ label: t('next'), disabled: !state.wishId, onClick: () => go('write') }} />
    </>
  );
}

export function WishLessonSheet({ wish, onClose, onChoose, state, t, targetScript }) {
  const [kana, setKana] = useState('kanji');
  useEffect(() => { setKana('kanji'); }, [wish]);
  const isOpen = !!wish;
  const w = wish || WISHES[0];
  const x = wishTexts(w, state, targetScript, t);
  const ja = targetScript === 'ja';
  const text = ja ? (kana === 'kana' ? w.jaKana : w.ja) : w.th;
  return (
    <BottomSheet isOpen={isOpen} onOpenChange={(o) => { if (!o) { window.speechSynthesis?.cancel?.(); onClose(); } }}
      label={x.target} height="tall" padding={5}>
      {isOpen && (
        <VStack gap={3} align="center" className="lk-lesson">
          <Badge variant="yellow" label={`${w.icon} ${x.cat}`} />
          <div className={`lk-lesson-target ${x.script}`}>{x.target}</div>
          {x.kana && <Text color="accent" size="lg">{x.kana}</Text>}
          <Text color="accent"><i>{x.reading}</i></Text>
          <Text color="secondary">{t('meaning')}: {x.native}</Text>
          <Button label={t('listen')} icon={<Icon icon={Volume2} />} onClick={() => speak(ja ? w.ja : w.th, ja ? 'ja-JP' : 'th-TH', t('noVoice'))} />
          {ja && (
            <SegmentedControl label={t('kanjiMode')} value={kana} onChange={setKana} size="sm">
              <SegmentedControlItem value="kanji" label={t('kanjiMode')} />
              <SegmentedControlItem value="kana" label={t('kanaMode')} />
            </SegmentedControl>
          )}
          <Mount className="lk-pattern" deps={[text, targetScript]}
            render={(el) => { const c = renderPattern(el, { text, script: targetScript, labels: patternLabels(t) }); return () => c?.stop?.(); }} />
          <HStack gap={1} align="center" className="lk-tip"><Lightbulb size={16} /><Text type="supporting" color="accent">{ja ? t('strokeTip') : t('thaiTip')}</Text></HStack>
          {onChoose && <Button label={t('chooseThis')} variant="primary" size="lg" width="100%" icon={<Icon icon={Check} />} onClick={() => onChoose(w)} />}
        </VStack>
      )}
    </BottomSheet>
  );
}

function CustomWishSheet({ isOpen, onClose, onChoose, state, t }) {
  const [text, setText] = useState(state.customWish);
  useEffect(() => { if (isOpen) setText(state.customWish); }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const clean = text.replace(/\s+/g, ' ').trim();
  const [preview, setPreview] = useState(clean);
  useEffect(() => { const id = setTimeout(() => setPreview(clean), 450); return () => clearTimeout(id); }, [clean]);
  return (
    <BottomSheet isOpen={isOpen} onOpenChange={(o) => { if (!o) onClose(); }} label={t('customTitle')} height="tall" padding={5} purpose="form">
      {isOpen && (
        <VStack gap={3}>
          <Heading level={3}>{t('customTitle')}</Heading>
          <TextArea label={t('customTitle')} isLabelHidden value={text} onChange={(v) => setText(v.slice(0, 60))}
            placeholder={t('customPlaceholder')} rows={2} hasAutoFocus />
          <Text type="supporting" color="secondary" justify="end" display="block">{[...clean].length}/60</Text>
          <Banner status="info" title={t('customNote')} collapsible={false} />
          {preview && (
            <Mount className="lk-pattern" deps={[preview]}
              render={(el) => { const c = renderPattern(el, { text: preview, script: scriptOf(preview), labels: patternLabels(t) }); return () => c?.stop?.(); }} />
          )}
          <Button label={t('customUse')} variant="primary" size="lg" width="100%" isDisabled={!clean} icon={<Icon icon={Check} />}
            onClick={() => onChoose(clean.slice(0, 60))} />
        </VStack>
      )}
    </BottomSheet>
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
  return (
    <>
      <VStack gap={4}>
        <StepHead title={t('writeTitle')} sub={t('writeSub')} />
        <div className="lk-paper">
          <span className="lk-paper-label">{t('writeYourName')}</span>
          <div className={`lk-paper-name ${targetScript}`}>{state.nameOut}</div>
          <span className="lk-paper-label">{t('writeYourWish')}</span>
          <div className={`lk-paper-wish ${x.script}`}>{x.target}</div>
        </div>
        <HStack gap={2} justify="center" wrap="wrap">
          <Button label={`${t('howToWrite')} · ${t('writeYourName')}`} size="sm" icon={<Icon icon={PenLine} />} onClick={() => setNameLesson(true)} />
          <Button label={`${t('howToWrite')} · ${t('writeYourWish')}`} size="sm" icon={<Icon icon={PenLine} />} onClick={() => setWishLesson(true)} />
        </HStack>
        <VStack gap={2}>
          <ClickableCard label={t('wayScreen')} onClick={openPad} padding={4} elevation="low" className="lk-way lk-way-rec">
            <HStack gap={3} align="center">
              <span className="lk-way-ico"><Smartphone size={24} /></span>
              <VStack gap={0.5} className="lk-grow">
                <span><Badge variant="yellow" label={`★ ${t('recommended')}`} /></span>
                <Text weight="semibold" size="lg">{t('wayScreen')}</Text>
                <Text type="supporting" color="secondary">{t('wayScreenSub')}</Text>
              </VStack>
              <Icon icon={ChevronRight} color="accent" />
            </HStack>
          </ClickableCard>
          <ClickableCard label={t('wayPaper')} onClick={() => go('capture')} padding={4} className="lk-way">
            <HStack gap={3} align="center">
              <span className="lk-way-ico"><FileText size={24} /></span>
              <VStack gap={0.5} className="lk-grow">
                <Text weight="semibold" size="lg">{t('wayPaper')}</Text>
                <Text type="supporting" color="secondary">{t('wayPaperSub')}</Text>
              </VStack>
              <Icon icon={ChevronRight} color="secondary" />
            </HStack>
          </ClickableCard>
        </VStack>
      </VStack>
      <PatternSheet isOpen={nameLesson} onClose={() => setNameLesson(false)} title={state.nameOut} text={state.nameOut} script={targetScript} t={t} />
      {w
        ? <WishLessonSheet wish={wishLesson ? w : null} onClose={() => setWishLesson(false)} state={state} t={t} targetScript={targetScript} />
        : <PatternSheet isOpen={wishLesson} onClose={() => setWishLesson(false)} title={x.target} text={x.target} script={x.script} t={t} />}
      <ActionBar onBack={() => go('wish')} backLabel={t('back')} primary={{ label: t('next'), onClick: () => go('capture') }} />
    </>
  );
}

function PatternSheet({ isOpen, onClose, title, text, script, t }) {
  return (
    <BottomSheet isOpen={isOpen} onOpenChange={(o) => { if (!o) onClose(); }} label={title} height="hug" padding={5}>
      {isOpen && (
        <VStack gap={3} align="center">
          <div className={`lk-lesson-target ${script}`}>{title}</div>
          <Mount className="lk-pattern" deps={[text, script]}
            render={(el) => { const c = renderPattern(el, { text, script, size: 'lg', labels: patternLabels(t) }); return () => c?.stop?.(); }} />
          <HStack gap={1} align="center" className="lk-tip"><Lightbulb size={16} /><Text type="supporting" color="accent">{script === 'ja' ? t('strokeTip') : t('thaiTip')}</Text></HStack>
        </VStack>
      )}
    </BottomSheet>
  );
}

/* ------------------------------------------------------------------ */
/* Capture / check                                                     */
/* ------------------------------------------------------------------ */
const CAPTURE_ART_PAPER = (
  <svg viewBox="0 0 200 130" aria-hidden="true" className="lk-cap-art">
    <rect x="62" y="8" width="76" height="106" rx="4" fill="#fffdf7" transform="rotate(-6 100 61)" />
    <g transform="rotate(-6 100 61)" stroke="#2b2118" strokeWidth="3" strokeLinecap="round" fill="none">
      <path d="M78 40c6-8 12 8 18 0s10 8 16 0" /><path d="M76 62c8-6 14 6 22 0s14 6 24 0" /><path d="M80 80c6-5 12 5 18 0" />
    </g>
    <g stroke="#5fd3b3" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M50 14v-8h10" /><path d="M150 14v-8h-10" /><path d="M50 116v8h10" /><path d="M150 116v8h-10" /></g>
  </svg>
);
const ZONES = ['base', 'innerPetal', 'outerPetal', 'flower'];

function CaptureStep(ctx) {
  const { state, update, t, go } = ctx;
  const fileRef = useRef(null);
  const openPad = useOpenPad(ctx);
  const c = state.capture;
  const captureOpts = () => ({
    strings: {
      captureHint: t('captureHint'), shoot: t('shoot'), cameraDenied: t('cameraDenied'), adjustTitle: t('adjustTitle'),
      autoFound: t('autoFound'), autoNotFound: t('autoNotFound'), retake: t('retake'), useThis: t('useThis'),
      processing: t('processing'), error: t('sendError'),
    },
    defaults: state.capture?.colors || DEFAULT_COLORS,
    onResult: (r) => { update({ capture: { dataURL: r.dataURL, colors: r.colors, found: r.found, inkRatio: r.inkRatio, source: r.source } }); vibrate(20); },
    toast, vibrate,
  });
  const openCamera = () => startCamera(captureOpts());
  const onFile = (e) => { const f = e.target.files?.[0]; if (f) captureFromFile(f, captureOpts()); e.target.value = ''; };
  const setColor = (zone, v) => update((s) => ({ capture: { ...s.capture, colors: { ...s.capture.colors, [zone]: v.toUpperCase() } } }));
  const hiddenFile = <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} data-a="file" />;

  return (
    <>
      {c ? (
        <VStack gap={4}>
          <StepHead title={t('resultTitle')} />
          <Card elevation="low" padding={3}>
            <div className="lk-extract"><img alt="" src={c.dataURL} /></div>
          </Card>
          {c.inkRatio !== undefined && c.inkRatio < 0.002 && <Banner status="warning" title={t('faintInk')} collapsible={false} />}
          <VStack gap={2}>
            <Text type="label" color="accent">{t('paletteHint')}</Text>
            <div className="lk-palette">
              {ZONES.map((z) => (
                <label className="lk-swatch" key={z}>
                  <span className="lk-sw" style={{ background: c.colors[z] }}>
                    <input type="color" value={c.colors[z].toLowerCase()} aria-label={t('zone')[z]} onChange={(e) => setColor(z, e.target.value)} />
                  </span>
                  <Text type="supporting" color="secondary">{t('zone')[z]}</Text>
                </label>
              ))}
            </div>
          </VStack>
          <HStack gap={2} justify="center" wrap="wrap">
            <Button label={t('retake')} icon={<Icon icon={Camera} />} onClick={openCamera} />
            <Button label={t('drawInstead')} icon={<Icon icon={PenLine} />} onClick={openPad} />
          </HStack>
        </VStack>
      ) : (
        <VStack gap={4}>
          <StepHead title={t('captureTitle')} sub={t('captureSub')} />
          <Card padding={5} elevation="low">
            <VStack gap={4} align="center">
              {CAPTURE_ART_PAPER}
              <HStack gap={1} wrap="wrap" justify="center">
                {t('tips').map((x, i) => <Badge key={x} variant="neutral" icon={[<Sun key="s" size={14} />, <ScanLine key="c" size={14} />, <FileText key="f" size={14} />][i]} label={x} />)}
              </HStack>
              <Button label={t('openCamera')} variant="primary" size="lg" width="100%" icon={<Icon icon={Camera} />} onClick={openCamera} />
              <Button label={t('upload')} size="lg" width="100%" icon={<Icon icon={ImageUp} />} onClick={() => fileRef.current?.click()} />
              <Button label={t('drawInstead')} variant="ghost" icon={<Icon icon={PenLine} />} onClick={openPad} />
            </VStack>
          </Card>
        </VStack>
      )}
      {hiddenFile}
      <ActionBar onBack={() => go('write')} backLabel={t('back')}
        primary={{ label: `🪷 ${t('sendTitle')}`, disabled: !c, onClick: () => go('send') }} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Send: the 3D river on the phone                                     */
/* ------------------------------------------------------------------ */
function SendView({ state, update, t, go, ceremony, justOpened, online }) {
  const viewRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [phase, setPhase] = useState('ready'); // ready | flying | sent
  const [scene, setScene] = useState('loading'); // loading | ok | none
  const [burst, setBurst] = useState(0);
  const sending = useRef(false);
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
    socket.timeout(10000).emit('spawn_krathong', payloadRef.current, (err, res) => {
      sending.current = false;
      if (err || !res?.ok) {
        const code = res?.error;
        toast(`${t('sendError')}${code === 'too_fast' ? ` · ${t('tooFast')}` : ''}`, 'err');
        setPhase('ready'); resetItem();
        return;
      }
      update((s) => ({ sent: s.sent + 1 }));
      setPhase('sent');
      audio.chime();
    });
  }, [t, update, resetItem]);
  const sendRef = useRef(send); sendRef.current = send;

  useEffect(() => {
    if (!c) { go('capture'); return undefined; }
    let dead = false;
    (async () => {
      try {
        const { hasWebGL } = await import('../public/js/scene-env.js');
        if (!hasWebGL()) throw new Error('no webgl');
        const { createFloatScene } = await import('../public/js/float-scene.js');
        const img = await loadImage(c.dataURL);
        if (dead) return;
        const fs = await createFloatScene(canvasRef.current, {
          colors: c.colors, signImage: img, locked: !ceremonyRef.current.opened, opened: ceremonyRef.current.opened,
          gestureElement: viewRef.current, labelContainer: viewRef.current, signName: state.nameOut,
          onLockedAttempt: () => { toast(`🔒 ${t('waiting')}`); vibrate(40); },
          onLaunch: () => { setPhase('flying'); audio.swoosh(); vibrate(25); },
          onExit: () => sendRef.current(),
        });
        if (dead) { fs.destroy(); return; }
        sceneRef.current = fs;
        setScene('ok');
      } catch (e) {
        console.warn(e);
        if (!dead) setScene('none');
      }
    })();
    return () => { dead = true; sceneRef.current?.destroy?.(); sceneRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { sceneRef.current?.setLocked(!ceremony.opened); }, [ceremony.opened, scene]);
  useEffect(() => {
    if (!justOpened || !sceneRef.current) return;
    setBurst(Date.now());
    sceneRef.current.celebrate();
    toast(`✨ ${t('unlocked')}`);
    vibrate([30, 60, 30]);
    audio.chime();
  }, [justOpened]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!c) return null;
  let bottom;
  if (phase === 'sent') {
    bottom = (
      <Card elevation="high" padding={5} className="lk-sent">
        <VStack gap={2} align="center">
          <span className="lk-sent-ico">🪷</span>
          <Heading level={2} justify="center">{t('sent')}</Heading>
          <Text color="secondary" justify="center" display="block">{t('sentSub')}</Text>
          <VStack gap={2} width="100%">
            <Button label={t('again')} variant="primary" size="lg" width="100%" icon={<Icon icon={RotateCcw} />} onClick={() => { setPhase('ready'); resetItem(); }} />
            <Button label={t('edit')} variant="ghost" width="100%" onClick={() => go('capture')} />
          </VStack>
        </VStack>
      </Card>
    );
  } else if (phase === 'flying') {
    bottom = <div className="lk-pill"><Spinner size="md" /><Text>{t('sending')}</Text></div>;
  } else if (!ceremony.opened) {
    bottom = (
      <div className="lk-pill">
        <span className="lk-pill-ico"><Lock size={20} /></span>
        <VStack gap={0}><Text weight="semibold">{t('waiting')}</Text><Text type="supporting" color="secondary">{t('waitingSub')}</Text></VStack>
      </div>
    );
  } else if (scene !== 'ok') {
    bottom = <Button label={t('tapToSend')} variant="primary" size="lg" width="100%" icon={<Icon icon={Sparkles} />} onClick={send} />;
  } else {
    bottom = (
      <div className="lk-swipe">
        <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 15l6-6 6 6" /></svg>
        <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 15l6-6 6 6" /></svg>
        <Text weight="semibold">{t('swipe')}</Text>
      </div>
    );
  }
  return (
    <div className="float-view lk-float" ref={viewRef}>
      {scene !== 'none' && <canvas className="three" ref={canvasRef} />}
      {burst > 0 && <div className="unlock-burst" key={burst} />}
      <div className="float-ui">
        <div className="float-top">
          <Button label={t('edit')} size="sm" variant="secondary" icon={<Icon icon={ChevronLeft} />} onClick={() => go('capture')} />
          <span className="lk-chip"><StatusDot variant={online ? 'success' : 'error'} /> 🪷 {t('sendTitle')}</span>
        </div>
        {scene === 'none' && (
          <VStack gap={3} align="center" className="lk-nowebgl">
            <img src={c.dataURL} alt="" />
            <Text color="secondary" justify="center" display="block">{t('noWebgl')}</Text>
          </VStack>
        )}
        <div className="float-bottom">{bottom}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
createRoot(document.getElementById('app')).render(<Root><App /></Root>);
