// Host / MC control page — React + Astryx.
// PIN login, opening-ceremony swipe, wish lessons on the projector, stage
// controls, background music, moderation. Same socket events as before.
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { VStack, HStack } from '@astryxdesign/core/Stack';
import { Grid } from '@astryxdesign/core/Grid';
import { Slider } from '@astryxdesign/core/Slider';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Spinner } from '@astryxdesign/core/Spinner';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import {
  Camera, ImageUp, Sparkles, MonitorPlay, QrCode, Volume2, VolumeX, Music, Upload, Trash2, RotateCcw,
  Eye, EyeOff, Link2, FileAudio, Lock, CheckCircle2, Users, Monitor, Waves, Flower2, LogIn, Flame, BookOpenText, Tag, PenLine,
} from 'lucide-react';

import { Root, toast, vibrate, LotusLogo, Scene } from './kit.jsx';
import { IconTile, WishTile } from './icons.jsx';
import { WISHES, getWish } from '../public/js/language-data.js';
import { startCamera, captureFromFile } from '../public/js/capture-ui.js';

const HOST_COLORS = { base: '#B8862B', innerPetal: '#FFD27A', outerPetal: '#F2A93B', flower: '#FFF1B8' };
const ss = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};
const socket = window.io({ transports: ['websocket', 'polling'] });
async function loadImage(src) {
  if (!src) return null;
  const img = new Image(); img.src = src;
  try { await img.decode(); return img; } catch { return null; }
}

function Host() {
  const [online, setOnline] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [boot, setBoot] = useState(null); // data from host_auth
  const auth = useCallback((p) => {
    socket.emit('host_auth', { pin: p }, (res) => {
      if (!res?.ok) {
        ss.del('hostPin'); setAuthed(false);
        setPinErr(res?.error === 'too_many_attempts' ? 'ลองผิดหลายครั้งเกินไป รีเฟรชหน้าแล้วลองใหม่' : 'PIN ไม่ถูกต้อง');
        return;
      }
      ss.set('hostPin', p); setPinErr(''); setBoot(res); setAuthed(true);
    });
  }, []);
  useEffect(() => {
    const onC = () => { setOnline(true); const p = ss.get('hostPin'); if (p) auth(p); };
    const onD = () => setOnline(false);
    socket.on('connect', onC); socket.on('disconnect', onD);
    if (socket.connected) onC();
    return () => { socket.off('connect', onC); socket.off('disconnect', onD); };
  }, [auth]);

  if (!authed) {
    return (
      <div className="hk-gate">
        <Card elevation="high" padding={6} maxWidth={400} width="100%">
          <form onSubmit={(e) => { e.preventDefault(); auth(pin.trim()); }}>
            <VStack gap={4} align="center">
              <LotusLogo size={64} />
              <VStack gap={1} align="center">
                <Badge variant="yellow" label="Host · ผู้ดำเนินรายการ" />
                <Heading level={1} justify="center">หน้าควบคุมพิธีเปิด</Heading>
                <Text color="secondary" justify="center" display="block">ใส่รหัส PIN ของผู้จัดงาน</Text>
              </VStack>
              <TextInput label="PIN" isLabelHidden type="password" inputMode="numeric" size="lg" value={pin} onChange={setPin}
                placeholder="••••" hasAutoFocus width="100%" status={pinErr ? { type: 'error', message: pinErr } : undefined} />
              <Button label="เข้าสู่ระบบ" type="submit" variant="primary" size="lg" width="100%" icon={<Icon icon={LogIn} />} />
              <HStack gap={1} align="center"><StatusDot variant={online ? 'success' : 'error'} /><Text type="supporting" color="secondary">{online ? 'เชื่อมต่อแล้ว' : 'กำลังเชื่อมต่อ…'}</Text></HStack>
            </VStack>
          </form>
        </Card>
      </div>
    );
  }
  return <Dashboard boot={boot} online={online} />;
}

/* ------------------------------------------------------------------ */
function Dashboard({ boot, online }) {
  const [ceremony, setCeremony] = useState({ opened: !!boot.opened, opening: !!boot.opening });
  const [stats, setStats] = useState(boot.stats || {});
  const [lessonOn, setLessonOn] = useState(boot.lesson?.wishId || null);
  const [mods, setMods] = useState(() => [...(boot.recent || [])].reverse());
  const [removed, setRemoved] = useState({});
  const [confirm, setConfirm] = useState(null); // 'clear' | 'reset'
  useEffect(() => {
    const onStats = (s) => s && setStats(s);
    const onState = (s) => setCeremony({ opened: !!s.opened, opening: !!s.opening });
    const onAdd = (k) => setMods((m) => [k, ...m].slice(0, 40));
    socket.on('stats', onStats); socket.on('ceremony_state', onState); socket.on('krathong_added', onAdd);
    return () => { socket.off('stats', onStats); socket.off('ceremony_state', onState); socket.off('krathong_added', onAdd); };
  }, []);
  const setLesson = (id) => socket.emit('show_lesson', { wishId: id }, (res) => { if (res?.ok) setLessonOn(res.lesson?.wishId || null); });
  const state = ceremony.opened ? { v: 'success', l: 'เปิดพิธีแล้ว · ผู้เข้าร่วมส่งกระทงได้', i: CheckCircle2 }
    : ceremony.opening ? { v: 'yellow', l: 'กำลังเปิดพิธี…', i: Sparkles }
      : { v: 'warning', l: 'รอพิธีเปิด · มือถือยังล็อกอยู่', i: Lock };

  return (
    <div className="hk-app">
      <header className="hk-head">
        <HStack gap={3} align="center">
          <LotusLogo size={40} />
          <VStack gap={0}>
            <Heading level={1}>ควบคุมพิธีลอยกระทง</Heading>
            <HStack gap={1} align="center"><StatusDot variant={online ? 'success' : 'error'} /><Text type="supporting" color="secondary">Host Control · {online ? 'เชื่อมต่อแล้ว' : 'ขาดการเชื่อมต่อ…'}</Text></HStack>
          </VStack>
        </HStack>
        <HStack gap={2} align="center" wrap="wrap">
          <Badge variant={state.v} icon={<Icon icon={state.i} size="sm" />} label={state.l} />
          <Button label="เปิดจอใหญ่" icon={<Icon icon={MonitorPlay} />} href="/stage" target="_blank" rel="noopener" />
        </HStack>
      </header>

      <Grid columns={{ minWidth: 180, repeat: 'fit' }} gap={3} className="hk-stats">
        <Stat icon={Users} value={stats.participants} label="ผู้เข้าร่วมออนไลน์" />
        <Stat icon={Monitor} value={stats.stages} label="จอใหญ่ที่เชื่อม" />
        <Stat icon={Flower2} value={stats.floated} label="ลอยแล้วทั้งหมด" />
        <Stat icon={Waves} value={stats.onRiver} label="อยู่บนแม่น้ำ" />
      </Grid>

      <div className="hk-grid">
        <CeremonyCard ceremony={ceremony} />
        <VStack gap={4}>
          <LessonCard lessonOn={lessonOn} setLesson={setLesson} />
          <StageCard boot={boot} />
        </VStack>
        <Card padding={5} className="hk-span">
          <VStack gap={3}>
            <HStack gap={2} align="center" justify="between" wrap="wrap">
              <VStack gap={0.5}>
                <Text type="label" color="accent">MODERATION</Text>
                <Heading level={2}>กระทงล่าสุด</Heading>
                <Text type="supporting" color="secondary">ถ้ามีข้อความไม่เหมาะสม กด “นำออก” เพื่อเอากระทงออกจากจอใหญ่</Text>
              </VStack>
              <HStack gap={2}>
                <Button label="ล้างแม่น้ำ" variant="destructive" icon={<Icon icon={Trash2} />} onClick={() => setConfirm('clear')} />
                <Button label="รีเซ็ตพิธี" variant="destructive" icon={<Icon icon={RotateCcw} />} onClick={() => setConfirm('reset')} />
              </HStack>
            </HStack>
            {mods.length === 0 ? (
              <EmptyState title="ยังไม่มีกระทง" description="กระทงที่ผู้เข้าร่วมส่งมาจะแสดงที่นี่" icon={<Flower2 size={32} />} isCompact />
            ) : (
              <Grid columns={{ minWidth: 300 }} gap={2}>
                {mods.map((k) => <ModItem key={k.id} k={k} removed={removed[k.id]} onRemove={() => socket.emit('remove_krathong', { id: k.id }, (r) => r?.ok && setRemoved((m) => ({ ...m, [k.id]: true })))} />)}
              </Grid>
            )}
          </VStack>
        </Card>
      </div>

      <AlertDialog isOpen={confirm === 'clear'} onOpenChange={(o) => !o && setConfirm(null)}
        title="ล้างแม่น้ำ?" description="กระทงทั้งหมดจะหายไปจากจอใหญ่ (พิธียังเปิดอยู่)" actionLabel="ล้างแม่น้ำ" cancelLabel="ยกเลิก"
        onAction={() => { setConfirm(null); socket.emit('clear_river', {}, (r) => r?.ok && toast('ล้างแม่น้ำแล้ว')); }} />
      <AlertDialog isOpen={confirm === 'reset'} onOpenChange={(o) => !o && setConfirm(null)}
        title="รีเซ็ตพิธี?" description="จอใหญ่จะกลับเป็นมืด และมือถือทุกเครื่องจะถูกล็อกจนกว่าจะเปิดพิธีใหม่" actionLabel="รีเซ็ตพิธี" cancelLabel="ยกเลิก"
        onAction={() => { setConfirm(null); socket.emit('reset_ceremony', {}, (r) => { if (r?.ok) { toast('รีเซ็ตแล้ว พร้อมเปิดพิธีใหม่'); setMods([]); setRemoved({}); } }); }} />
    </div>
  );
}

const Stat = ({ icon, value, label }) => (
  <Card padding={4}>
    <HStack gap={3} align="center">
      <span className="hk-stat-ico"><Icon icon={icon} /></span>
      <VStack gap={0}>
        <Text size="2xl" weight="bold" hasTabularNumbers>{value ?? 0}</Text>
        <Text type="supporting" color="secondary">{label}</Text>
      </VStack>
    </HStack>
  </Card>
);

/* ---------------- opening ceremony ---------------- */
function CeremonyCard({ ceremony }) {
  const padRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [sign, setSign] = useState('ลอยกระทง 2569');
  const [hostK, setHostK] = useState({ colors: { ...HOST_COLORS }, dataURL: null });
  const [noGL, setNoGL] = useState(false);
  const fileRef = useRef(null);
  const live = useRef({}); live.current = { sign, hostK, ceremony };

  const start = useCallback(() => {
    const { hostK: k, sign: s } = live.current;
    socket.timeout(10000).emit('start_ceremony', { krathong: { id: `host_${Date.now()}`, colors: k.colors, handwritingImageBase64: k.dataURL, displayName: s.trim() || 'ลอยกระทง' } }, (err, res) => {
      if (err || !res?.ok) { toast(res?.error === 'already_open' ? 'พิธีเปิดไปแล้ว' : 'เริ่มพิธีไม่สำเร็จ', 'err'); refresh(); return; }
      toast('เริ่มพิธีเปิดแล้ว มือถือผู้เข้าร่วมจะปลดล็อกในไม่กี่วินาที');
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const refresh = useCallback(async () => {
    const fs = sceneRef.current; if (!fs) return;
    const { hostK: k, sign: s, ceremony: c } = live.current;
    const img = await loadImage(k.dataURL);
    fs.setKrathong({ colors: k.colors, signImage: img, signText: img ? '' : s.trim(), signSubText: img ? '' : 'ロイクラトン', isHost: true });
    fs.setLocked(c.opened || c.opening);
  }, []);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const { hasWebGL } = await import('../public/js/scene-env.js');
        if (!hasWebGL()) throw new Error('no webgl');
        const { createFloatScene } = await import('../public/js/float-scene.js');
        const c = live.current.ceremony;
        const fs = await createFloatScene(canvasRef.current, {
          colors: HOST_COLORS, signText: live.current.sign, signSubText: 'ロイクラトン', isHost: true,
          locked: c.opened || c.opening, opened: c.opened, gestureElement: padRef.current, labelContainer: padRef.current, labelClass: 'pad',
          onLockedAttempt: () => toast(live.current.ceremony.opened ? 'พิธีเปิดไปแล้ว' : 'กำลังเปิดพิธี…'),
          onLaunch: () => vibrate(30),
          onExit: () => start(),
        });
        if (dead) { fs.destroy(); return; }
        sceneRef.current = fs;
        refresh();
      } catch (e) { console.warn(e); if (!dead) setNoGL(true); }
    })();
    return () => { dead = true; sceneRef.current?.destroy?.(); sceneRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [ceremony.opened, ceremony.opening, hostK, refresh]);
  useEffect(() => { if (hostK.dataURL) return undefined; const id = setTimeout(refresh, 400); return () => clearTimeout(id); }, [sign]); // eslint-disable-line react-hooks/exhaustive-deps

  const captureOpts = () => ({
    strings: {
      captureHint: 'ถ่ายกระดาษที่เขียนข้อความเปิดงาน จากด้านบน ให้เห็นกระดาษทั้งแผ่น', shoot: 'ถ่ายภาพ',
      cameraDenied: 'เปิดกล้องไม่ได้ ลองเลือกรูปจากเครื่องแทน', adjustTitle: 'ปรับมุมกระดาษ', autoFound: 'เจอกระดาษแล้ว ตรวจมุมอีกครั้ง',
      autoNotFound: 'ลากจุดทั้ง 4 ไปที่มุมกระดาษ', retake: 'ถ่ายใหม่', useThis: 'ใช้ภาพนี้', processing: 'กำลังประมวลผล…', error: 'ประมวลผลภาพไม่สำเร็จ',
    },
    defaults: HOST_COLORS, toast, vibrate,
    onResult: (r) => { setHostK({ colors: r.colors, dataURL: r.dataURL }); toast('ใช้ลายมือจากภาพแล้ว'); },
  });
  const busy = ceremony.opened || ceremony.opening;
  return (
    <Card padding={5}>
      <VStack gap={3}>
        <VStack gap={0.5}>
          <Text type="label" color="accent">OPENING CEREMONY</Text>
          <HStack gap={2} align="center"><IconTile icon={Flame} tone="gold" size={40} /><Heading level={2}>กระทงปฐมฤกษ์</Heading></HStack>
          <Text type="supporting" color="secondary">ถ่ายกระดาษที่พิธีกรเขียนข้อความเปิดงาน หรือใช้กระทงสีทองพร้อมข้อความ แล้ว <b>ปัดขึ้น</b> บนจอด้านล่างเพื่อเปิดงาน — มือถือของผู้เข้าร่วมจะปลดล็อกพร้อมคลื่นแสงสีทองบนจอใหญ่</Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button label="ถ่ายกระดาษข้อความ" icon={<Icon icon={Camera} />} onClick={() => startCamera(captureOpts())} />
          <Button label="เลือกรูป" icon={<Icon icon={ImageUp} />} onClick={() => fileRef.current?.click()} />
          <Button label="ใช้กระทงทอง" variant="ghost" icon={<Icon icon={Sparkles} />} onClick={() => setHostK({ colors: { ...HOST_COLORS }, dataURL: null })} />
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) captureFromFile(f, captureOpts()); e.target.value = ''; }} />
        </HStack>
        <TextInput label="ข้อความบนป้ายกระทงทอง" value={sign} onChange={(v) => setSign(v.slice(0, 24))} isDisabled={!!hostK.dataURL}
          description={hostK.dataURL ? 'ตอนนี้ใช้ลายมือจากภาพ — กด “ใช้กระทงทอง” เพื่อกลับมาใช้ข้อความ' : undefined} />
        <div className="ceremony-pad hk-pad" ref={padRef}>
          {!noGL && <canvas ref={canvasRef} />}
          <div className="pad-ui">
            {noGL && !busy && <Button label="เริ่มพิธีเปิด" variant="primary" size="lg" icon={<Icon icon={Flame} />} onClick={start} />}
            {busy ? (
              <div className="lk-pill">{ceremony.opened ? <><Icon icon={CheckCircle2} color="success" /><Text>พิธีเปิดแล้ว — กด “รีเซ็ตพิธี” หากต้องการซ้อมใหม่</Text></> : <><Spinner /><Text>กำลังเปิดพิธีบนจอใหญ่…</Text></>}</div>
            ) : !noGL && (
              <div className="lk-swipe">
                <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 15l6-6 6 6" /></svg>
                <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 15l6-6 6 6" /></svg>
                <Text weight="semibold">ปัดหน้าจอขึ้นเพื่อลอยกระทงปฐมฤกษ์</Text>
              </div>
            )}
          </div>
        </div>
      </VStack>
    </Card>
  );
}

/* ---------------- lessons ---------------- */
function LessonCard({ lessonOn, setLesson }) {
  return (
    <Card padding={5}>
      <VStack gap={3}>
        <VStack gap={0.5}>
          <Text type="label" color="accent">LANGUAGE LESSON</Text>
          <HStack gap={2} align="center"><IconTile icon={BookOpenText} tone="sky" size={40} /><Heading level={2}>สอนคำอวยพรบนจอใหญ่</Heading></HStack>
          <Text type="supporting" color="secondary">แตะเพื่อแสดงคำอวยพรภาษาไทย–ญี่ปุ่นพร้อมคำอ่านบนโปรเจกเตอร์ ใช้สอนการออกเสียงก่อนให้ทุกคนเลือกคำ</Text>
        </VStack>
        <VStack gap={2}>
          {WISHES.map((w) => {
            const on = lessonOn === w.id;
            return (
              <div key={w.id} className={`hk-lesson ${on ? 'on' : ''}`}>
                <WishTile id={w.id} size={44} />
                <VStack gap={0} className="lk-grow">
                  <span className="lk-wish-target th hk-small">{w.th}</span>
                  <Text type="supporting" color="secondary">{w.ja}</Text>
                </VStack>
                <Button label={on ? 'กำลังแสดง' : 'แสดง'} size="sm" variant={on ? 'primary' : 'secondary'}
                  icon={<Icon icon={on ? Eye : MonitorPlay} />} onClick={() => setLesson(on ? null : w.id)} />
              </div>
            );
          })}
        </VStack>
        <Button label="ซ่อนบทเรียน" variant="ghost" icon={<Icon icon={EyeOff} />} onClick={() => setLesson(null)} isDisabled={!lessonOn} />
      </VStack>
    </Card>
  );
}

/* ---------------- stage controls, music, join link ---------------- */
function StageCard({ boot }) {
  const [vol, setVol] = useState(0.8);
  const [labels, setLabels] = useState('labels_all');
  const [joinUrl, setJoinUrl] = useState(boot.joinUrl || '');
  const [qrT, setQrT] = useState(Date.now());
  const [bgm, setBgm] = useState(null);
  const [upload, setUpload] = useState(null); // 0..100 while uploading
  const fileRef = useRef(null);
  const volTimer = useRef(0);
  const ctl = (action, extra = {}, quiet = false) => socket.emit('stage_control', { action, ...extra }, (r) => r?.ok && !quiet && toast('ส่งคำสั่งไปจอใหญ่แล้ว'));
  const refreshBgm = useCallback(async () => {
    try { const a = await (await fetch('/api/assets', { cache: 'no-store' })).json(); setBgm(a.bgmName || null); } catch { /* ignore */ }
  }, []);
  useEffect(() => { refreshBgm(); }, [refreshBgm]);
  const saveJoin = (url) => socket.emit('set_join_url', { url }, (res) => {
    if (!res?.ok) { toast('ลิงก์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย http:// หรือ https://)', 'err'); return; }
    setJoinUrl(res.joinUrl); setQrT(Date.now()); toast('อัปเดต QR บนจอใหญ่แล้ว');
  });
  const onMusic = (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { toast('ไฟล์ใหญ่เกิน 25 MB', 'err'); return; }
    const xhr = new XMLHttpRequest();
    setUpload(0);
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) setUpload((ev.loaded / ev.total) * 100); };
    xhr.onload = () => {
      setUpload(null);
      if (xhr.status === 200) { toast('อัปโหลดเพลงแล้ว จอใหญ่จะเปลี่ยนเพลงทันที'); refreshBgm(); }
      else if (xhr.status === 415) toast('ไฟล์นี้ไม่ใช่ไฟล์เสียงที่รองรับ (ใช้ MP3, M4A, OGG หรือ WAV)', 'err');
      else if (xhr.status === 413) toast('ไฟล์ใหญ่เกินไป', 'err');
      else toast('อัปโหลดไม่สำเร็จ', 'err');
    };
    xhr.onerror = () => { setUpload(null); toast('อัปโหลดไม่สำเร็จ', 'err'); };
    xhr.open('POST', '/api/bgm');
    xhr.setRequestHeader('Content-Type', f.type || 'audio/mpeg');
    xhr.setRequestHeader('X-Host-Pin', ss.get('hostPin') || '');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(f.name));
    xhr.send(f);
  };
  const removeMusic = async () => {
    const r = await fetch('/api/bgm', { method: 'DELETE', headers: { 'X-Host-Pin': ss.get('hostPin') || '' } });
    if (r.ok) { toast('กลับไปใช้เพลงของระบบแล้ว'); refreshBgm(); }
  };
  return (
    <Card padding={5}>
      <VStack gap={4}>
        <VStack gap={0.5}>
          <Text type="label" color="accent">STAGE SCREEN</Text>
          <HStack gap={2} align="center"><IconTile icon={Monitor} tone="violet" size={40} /><Heading level={2}>จอใหญ่</Heading></HStack>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button label="QR ใหญ่" icon={<Icon icon={QrCode} />} onClick={() => ctl('qr_big')} />
          <Button label="QR เล็ก" icon={<Icon icon={QrCode} />} variant="ghost" onClick={() => ctl('qr_small')} />
          <Button label="เปิดเสียง" icon={<Icon icon={Volume2} />} onClick={() => ctl('music_on')} />
          <Button label="ปิดเสียง" icon={<Icon icon={VolumeX} />} variant="ghost" onClick={() => ctl('music_off')} />
        </HStack>
        <Slider label="ระดับเสียงเพลง" value={vol} min={0} max={1} step={0.05} width="100%" formatValue={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => { setVol(v); clearTimeout(volTimer.current); volTimer.current = setTimeout(() => ctl('volume', { value: v }, true), 120); }} />
        <div className="lk-divider" />
        <VStack gap={2}>
          <HStack gap={1} align="center"><Icon icon={Music} color="accent" /><Text weight="semibold">เพลงประกอบบนจอใหญ่</Text></HStack>
          <Text type="supporting" color="secondary">ตอนนี้: <b>{bgm || 'เพลงที่ระบบแต่งเอง (สไตล์ดนตรีไทย)'}</b></Text>
          <HStack gap={2} wrap="wrap">
            <Button label="อัปโหลดเพลง (MP3/M4A ไม่เกิน 25 MB)" icon={<Icon icon={Upload} />} isLoading={upload !== null} onClick={() => fileRef.current?.click()} />
            {bgm && <Button label="ใช้เพลงของระบบแทน" variant="ghost" icon={<Icon icon={FileAudio} />} onClick={removeMusic} />}
            <input ref={fileRef} type="file" accept="audio/*" hidden onChange={onMusic} />
          </HStack>
          {upload !== null && <ProgressBar label="กำลังอัปโหลด" value={upload} hasValueLabel />}
          <Banner status="warning" title="ใช้เฉพาะเพลงที่มีสิทธิ์เปิดในงาน" description="ซื้อหรือได้รับอนุญาตแล้ว · ไฟล์เก็บไว้ชั่วคราว ถ้าเซิร์ฟเวอร์รีสตาร์ตต้องอัปโหลดใหม่" collapsible={false} />
        </VStack>
        <div className="lk-divider" />
        <VStack gap={2}>
          <HStack gap={1} align="center"><Icon icon={Tag} color="accent" /><Text weight="semibold">ป้ายชื่อบนกระทง</Text></HStack>
          <SegmentedControl label="ป้ายชื่อบนกระทง" value={labels} onChange={(v) => { setLabels(v); ctl(v); }} layout="fill">
            <SegmentedControlItem value="labels_all" label="อัตโนมัติ (แนะนำ)" />
            <SegmentedControlItem value="labels_near" label="เฉพาะลำใกล้ ๆ" />
            <SegmentedControlItem value="labels_off" label="ซ่อน" />
          </SegmentedControl>
        </VStack>
        <div className="lk-divider" />
        <VStack gap={2}>
          <TextInput label="ลิงก์สำหรับผู้เข้าร่วม (ใช้สร้าง QR บนจอใหญ่)" value={joinUrl} onChange={setJoinUrl} startIcon={<Link2 size={16} />}
            placeholder="https://…" onEnter={() => saveJoin(joinUrl.trim())} width="100%" />
          <HStack gap={2} wrap="wrap" align="center">
            <Button label="บันทึก" variant="primary" onClick={() => saveJoin(joinUrl.trim())} />
            <Button label="ใช้ลิงก์ของหน้านี้" variant="ghost" onClick={() => saveJoin(`${location.origin}/`)} />
            <img className="hk-qr" alt="QR" src={`/qr.svg?t=${qrT}`} />
          </HStack>
        </VStack>
      </VStack>
    </Card>
  );
}

/* ---------------- moderation item ---------------- */
function ModItem({ k, removed, onRemove }) {
  const wish = getWish(k.selectedWishId);
  const time = new Date(k.receivedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  return (
    <div className={`hk-mod ${removed ? 'removed' : ''}`}>
      <div className="hk-thumb">{k.handwritingImageBase64 ? <img alt="" src={k.handwritingImageBase64} /> : <Flower2 size={22} />}</div>
      <VStack gap={0.5} className="lk-grow">
        <Text weight="semibold" maxLines={1}>{k.displayName || '(ไม่มีชื่อ)'}</Text>
        <Text type="supporting" color="secondary" maxLines={1}>{time} · {wish ? wish.th : (k.customWish || '')}</Text>
        <HStack gap={0.5}>{Object.values(k.colors || {}).map((c, i) => <i key={i} className="hk-dot" style={{ background: c }} />)}</HStack>
      </VStack>
      {k.isHost ? <Badge variant="yellow" label="พิธีกร" />
        : <Button label={removed ? 'นำออกแล้ว' : 'นำออก'} size="sm" variant="destructive" isDisabled={removed} onClick={onRemove} />}
    </div>
  );
}

createRoot(document.getElementById('app')).render(<Root><Scene /><Host /></Root>);
