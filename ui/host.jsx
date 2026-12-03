import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Root, toast, vibrate, Button, TextField, Segmented, Confirm } from './kit.jsx';
import { Icon, Mark, Wordmark } from './icons.jsx';
import { WISHES, getWish } from '../public/js/language-data.js';
import { startCamera, captureFromFile } from '../public/js/capture-ui.js';
import { HOST_COLORS } from '../lib/validate.js';

const ss = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  del(k) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};
const socket = window.io({ transports: ['websocket', 'polling'] });
document.body.classList.add('host-page');
async function loadImage(src) {
  if (!src) return null;
  const img = new Image(); img.src = src;
  try { await img.decode(); return img; } catch { return null; }
}
const Conn = ({ online, on = 'เชื่อมต่อแล้ว', off = 'ขาดการเชื่อมต่อ…' }) => (
  <span className="conn" role="status"><span className={`dot ${online ? 'on' : 'off'}`} />{online ? on : off}</span>
);

function Host() {
  const [online, setOnline] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [boot, setBoot] = useState(null); // data from host_auth
  const [session, setSession] = useState(0);
  const auth = useCallback((p) => {
    socket.emit('host_auth', { pin: p }, (res) => {
      if (!res?.ok) {
        ss.del('hostPin'); setAuthed(false);
        setPinErr(res?.error === 'too_many_attempts' ? 'ลองผิดหลายครั้งเกินไป รีเฟรชหน้าแล้วลองใหม่' : 'PIN ไม่ถูกต้อง');
        return;
      }
      ss.set('hostPin', p); setPinErr(''); setBoot(res); setSession((n) => n + 1); setAuthed(true);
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
      <main className="gate">
        <div className="gate-box">
          <Mark size={72} />
          <div>
            <h1>หน้าควบคุมพิธี</h1>
            <p>ใส่รหัส PIN ของผู้จัดงาน</p>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); auth(pin.trim()); }}>
            <TextField className="pin" label="PIN" hideLabel type="password" inputMode="numeric" autoComplete="off" value={pin}
              onChange={(e) => setPin(e.target.value)} placeholder="••••" autoFocus msg={pinErr || undefined} tone="err" />
            <Button type="submit" variant="primary" size="lg" block icon="enter">เข้าสู่ระบบ</Button>
          </form>
          <Conn online={online} off="กำลังเชื่อมต่อ…" />
        </div>
      </main>
    );
  }
  return <Dashboard key={session} boot={boot} online={online} />;
}

/* ------------------------------------------------------------------ */
const STATES = {
  wait: { icon: 'lock', label: 'รอพิธีเปิด · มือถือยังล็อก' },
  opening: { icon: 'flame', label: 'กำลังเปิดพิธี…' },
  open: { icon: 'check', label: 'เปิดพิธีแล้ว · ส่งกระทงได้' },
};

function Dashboard({ boot, online }) {
  const [ceremony, setCeremony] = useState({ opened: !!boot.opened, opening: !!boot.opening });
  const [stats, setStats] = useState(boot.stats || {});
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
  const phase = ceremony.opened ? 'open' : ceremony.opening ? 'opening' : 'wait';
  const st = STATES[phase];
  const showMods = phase !== 'wait' || mods.length > 0;

  return (
    <div className="host">
      <header className="h-top">
        <Wordmark size={30} />
        <span className="h-role">ผู้ดำเนินรายการ · Host</span>
        <div className="h-right">
          <span className={`h-state ${phase}`} role="status"><Icon name={st.icon} size={20} />{st.label}</span>
          <a className="btn btn-sm" href="/stage" target="_blank" rel="noopener"><Icon name="screen" size={20} />เปิดจอใหญ่<Icon name="arrow-out" size={16} /></a>
        </div>
      </header>
      {!online && <div className="h-offline" role="alert"><Icon name="alert" size={20} />ขาดการเชื่อมต่อกับเซิร์ฟเวอร์ กำลังเชื่อมใหม่… คำสั่งจะใช้ได้อีกครั้งเมื่อกลับมาออนไลน์</div>}

      <section className="h-stats" aria-label="ตัวเลขสด">
        <Stat icon="people" value={stats.participants} label="ผู้เข้าร่วมออนไลน์" />
        <Stat icon="screen" value={stats.stages} label="จอใหญ่ที่เชื่อม" warn={!stats.stages} />
        <Stat icon="arrow-up" value={stats.floated} label="ลอยแล้วทั้งหมด" />
        <Stat icon="waves" value={stats.onRiver} label="อยู่บนแม่น้ำ" />
      </section>

      <div className="h-main">
        <CeremonySection ceremony={ceremony} />
        <LessonSection boot={boot} />
        <StageSection boot={boot} stages={stats.stages ?? 0} />
        {showMods && <section className="h-mod-sec" aria-labelledby="sec-mod">
          <div className="h-mod-head">
            <div className="h-sec-head"><Icon name="waves" size={22} /><h2 id="sec-mod">กระทงล่าสุด</h2>{mods.length > 0 && <span className="h-count tnum">{mods.length}</span>}</div>
            <div className="h-row">
              <Button size="sm" variant="danger" icon="trash" onClick={() => setConfirm('clear')}>ล้างแม่น้ำ</Button>
              <Button size="sm" variant="danger" icon="restart" onClick={() => setConfirm('reset')}>รีเซ็ตพิธี</Button>
            </div>
            <p className="h-desc">ข้อความไม่เหมาะสม กด “นำออก” เพื่อเอากระทงลำนั้นออกจากจอใหญ่ (ไม่รวมกระทงพิธีเปิด)</p>
          </div>
          {mods.length === 0 ? (
            <div className="h-empty"><Mark size={40} /><span>ยังไม่มีกระทง กระทงที่ผู้เข้าร่วมส่งมาจะแสดงที่นี่</span></div>
          ) : (
            <div className="h-mods">
              {mods.map((k) => (
                <ModItem key={k.id} k={k} removed={removed[k.id]}
                  onRemove={(done) => socket.emit('remove_krathong', { id: k.id }, (r) => {
                    done();
                    if (r?.ok) setRemoved((m) => ({ ...m, [k.id]: true }));
                    else toast('นำออกไม่สำเร็จ', 'err');
                  })} />
              ))}
            </div>
          )}
        </section>}
      </div>

      <Confirm open={confirm === 'clear'} onClose={() => setConfirm(null)}
        title="ล้างแม่น้ำ?" body="กระทงทั้งหมดจะหายไปจากจอใหญ่ พิธียังเปิดอยู่และผู้เข้าร่วมส่งใหม่ได้" action="ล้างแม่น้ำ" cancel="ยกเลิก"
        onAction={() => { setConfirm(null); socket.emit('clear_river', {}, (r) => toast(r?.ok ? 'ล้างแม่น้ำแล้ว' : 'ล้างแม่น้ำไม่สำเร็จ', r?.ok ? '' : 'err')); }} />
      <Confirm open={confirm === 'reset'} onClose={() => setConfirm(null)}
        title="รีเซ็ตพิธี?" body="จอใหญ่จะกลับเป็นรอพิธีเปิด และมือถือทุกเครื่องจะล็อกจนกว่าจะเปิดพิธีใหม่" action="รีเซ็ตพิธี" cancel="ยกเลิก"
        onAction={() => {
          setConfirm(null);
          socket.emit('reset_ceremony', {}, (r) => {
            if (!r?.ok) { toast('รีเซ็ตไม่สำเร็จ', 'err'); return; }
            toast('รีเซ็ตแล้ว พร้อมเปิดพิธีใหม่'); setMods([]); setRemoved({});
          });
        }} />
    </div>
  );
}

const Stat = ({ icon, value, label, warn = false }) => (
  <div className={`h-stat ${warn ? 'is-warn' : ''}`}>
    <b className="tnum">{value ?? 0}</b>
    <span><Icon name={warn ? 'alert' : icon} size={16} />{label}</span>
  </div>
);

const SecHead = ({ id, icon, title }) => <div className="h-sec-head"><Icon name={icon} size={22} /><h2 id={id}>{title}</h2></div>;

/* ---------------- opening ceremony ---------------- */
function CeremonySection({ ceremony }) {
  const padRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [sign, setSign] = useState('ลอยกระทง 2569');
  const [hostK, setHostK] = useState({ colors: { ...HOST_COLORS }, dataURL: null });
  const [noGL, setNoGL] = useState(false);
  const fileRef = useRef(null);
  const live = useRef({}); live.current = { sign, hostK, ceremony };

  const refresh = useCallback(async () => {
    const fs = sceneRef.current; if (!fs) return;
    const { hostK: k, sign: s, ceremony: c } = live.current;
    const img = await loadImage(k.dataURL);
    fs.setKrathong({ colors: k.colors, signImage: img, signText: img ? '' : s.trim(), signSubText: img ? '' : 'ロイクラトン', isHost: true });
    fs.setLocked(c.opened || c.opening);
  }, []);
  const start = useCallback(() => {
    const { hostK: k, sign: s } = live.current;
    socket.timeout(10000).emit('start_ceremony', { krathong: { id: `host_${Date.now()}`, colors: k.colors, handwritingImageBase64: k.dataURL, displayName: s.trim() || 'ลอยกระทง' } }, (err, res) => {
      if (err || !res?.ok) { toast(res?.error === 'already_open' ? 'พิธีเปิดไปแล้ว' : 'เริ่มพิธีไม่สำเร็จ ลองปัดอีกครั้ง', 'err'); refresh(); return; }
      toast('เริ่มพิธีเปิดแล้ว มือถือผู้เข้าร่วมจะปลดล็อกในไม่กี่วินาที');
    });
  }, [refresh]);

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
      close: 'ปิด', upload: 'เลือกรูป',
    },
    defaults: HOST_COLORS, toast, vibrate,
    onResult: (r) => { setHostK({ colors: r.colors, dataURL: r.dataURL }); toast('ใช้ลายมือจากภาพแล้ว'); },
  });
  const busy = ceremony.opened || ceremony.opening;
  let padUi;
  if (ceremony.opened) padUi = <div className="status-line" role="status"><Icon name="check" /><span>เปิดพิธีแล้ว<small>ซ้อมใหม่ได้ที่ “รีเซ็ตพิธี”</small></span></div>;
  else if (ceremony.opening) padUi = <div className="status-line" role="status"><span className="spin" />กำลังเปิดพิธีบนจอใหญ่…</div>;
  else if (noGL) padUi = <Button variant="primary" size="lg" icon="flame" onClick={start} style={{ pointerEvents: 'auto' }}>เริ่มพิธีเปิด</Button>;
  else padUi = <div className="swipe"><Icon name="arrow-up" size={30} /><Icon name="arrow-up" size={30} /><span>ปัดขึ้นเพื่อลอยกระทงปฐมฤกษ์</span></div>;

  return (
    <section className={`h-sec h-cer ${ceremony.opened ? 'is-open' : ''}`} aria-labelledby="sec-cer">
      <SecHead id="sec-cer" icon="flame" title="พิธีเปิด · กระทงปฐมฤกษ์" />
      {ceremony.opened && <p className="h-cer-done"><Icon name="check" size={18} />เปิดพิธีแล้ว ซ้อมใหม่ได้ที่ “รีเซ็ตพิธี”</p>}
      <p className="h-desc">ปัดกระทงทองขึ้นเพื่อเปิดงาน มือถือของผู้เข้าร่วมจะปลดล็อกพร้อมคลื่นแสงบนจอใหญ่</p>
      <div className="ceremony-pad h-pad" ref={padRef}>
        {!noGL && <canvas ref={canvasRef} />}
        <div className="pad-ui">{padUi}</div>
      </div>
      {!ceremony.opened && <div className="h-pad-tools">
        <TextField label="ข้อความบนป้ายกระทงทอง" value={sign} onChange={(e) => setSign(e.target.value.slice(0, 24))} disabled={!!hostK.dataURL || busy}
          msg={hostK.dataURL ? 'ตอนนี้ใช้ลายมือจากภาพ' : undefined} />
        <div className="h-row">
          <Button size="sm" icon="camera" disabled={busy} onClick={() => startCamera(captureOpts())}>ถ่ายกระดาษข้อความ</Button>
          <Button size="sm" icon="image" disabled={busy} onClick={() => fileRef.current?.click()}>เลือกรูป</Button>
          {hostK.dataURL && <Button size="sm" variant="quiet" icon="restart" disabled={busy} onClick={() => setHostK({ colors: { ...HOST_COLORS }, dataURL: null })}>ใช้ข้อความแทนภาพ</Button>}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) captureFromFile(f, captureOpts()); e.target.value = ''; }} />
        </div>
      </div>}
    </section>
  );
}

/* ---------------- lessons ---------------- */
function LessonSection({ boot }) {
  const [on, setOn] = useState(boot.lesson?.wishId || null);
  const [pending, setPending] = useState(null);
  const show = (id) => {
    setPending(id ?? 'hide');
    socket.timeout(5000).emit('show_lesson', { wishId: id }, (err, res) => {
      setPending(null);
      if (err || !res?.ok) { toast('ส่งบทเรียนไปจอใหญ่ไม่สำเร็จ', 'err'); return; }
      setOn(res.lesson?.wishId || null);
    });
  };
  return (
    <section className="h-sec" aria-labelledby="sec-lesson">
      <SecHead id="sec-lesson" icon="book" title="สอนคำอวยพร" />
      <p className="h-desc">แสดงคำอวยพรไทย–ญี่ปุ่นพร้อมคำอ่านบนจอใหญ่ ใช้สอนออกเสียงก่อนให้ทุกคนเลือกคำ</p>
      <div className="h-lessons">
        {WISHES.map((w) => {
          const live = on === w.id;
          return (
            <div key={w.id} className={`h-lesson ${live ? 'on' : ''}`}>
              <Icon name={w.id} />
              <div>
                <span className="th">{w.th}</span>
                <span className="jp" lang="ja">{w.ja}</span>
                {live && <span className="h-live"><span className="dot on" />กำลังแสดงบนจอใหญ่</span>}
              </div>
              <Button size="sm" aria-pressed={live} busy={pending === w.id} icon={live ? 'eye-off' : 'screen'}
                onClick={() => show(live ? null : w.id)}>{live ? 'ซ่อน' : 'แสดง'}</Button>
            </div>
          );
        })}
      </div>
      <div className="h-lesson-foot">
        <span>{on ? 'จอใหญ่กำลังแสดงบทเรียน' : 'จอใหญ่ไม่ได้แสดงบทเรียน'}</span>
        <Button size="sm" variant="quiet" icon="eye-off" disabled={!on} busy={pending === 'hide'} onClick={() => show(null)}>ซ่อนบทเรียน</Button>
      </div>
    </section>
  );
}

/* ---------------- stage controls, music, join link ---------------- */
function Ack({ s }) {
  if (!s) return null;
  if (s === 'busy') return <span className="h-ack"><span className="spin" />กำลังส่ง</span>;
  if (s === 'err') return <span className="h-ack err"><Icon name="alert" size={14} />ส่งไม่สำเร็จ</span>;
  return <span className="h-ack"><Icon name="check" size={14} />จอใหญ่รับคำสั่งแล้ว</span>;
}

const BGM_ERRORS = {
  invalid_url: 'ลิงก์นี้ไม่ใช่ลิงก์วิดีโอ YouTube',
  not_embeddable: 'วิดีโอนี้เป็นวิดีโอส่วนตัว หรือเจ้าของไม่อนุญาตให้เล่นนอก YouTube ลองลิงก์อื่น',
  not_found: 'ไม่พบวิดีโอนี้ใน YouTube',
};

function StageSection({ boot, stages }) {
  const [qr, setQr] = useState('qr_small');
  const [music, setMusic] = useState('music_on');
  const [labels, setLabels] = useState('labels_all');
  const [vol, setVol] = useState(0.8);
  const [ack, setAck] = useState({});
  const [joinUrl, setJoinUrl] = useState(boot.joinUrl || '');
  const [qrT, setQrT] = useState(Date.now());
  const [bgm, setBgm] = useState({}); // /api/assets: bgmName, bgmYoutube
  const [ytUrl, setYtUrl] = useState('');
  const [ytBusy, setYtBusy] = useState(false);
  const volTimer = useRef(0);
  const ackTimers = useRef({});

  const ctl = (group, action, extra = {}, apply) => {
    clearTimeout(ackTimers.current[group]);
    setAck((a) => ({ ...a, [group]: 'busy' }));
    socket.timeout(5000).emit('stage_control', { action, ...extra }, (err, r) => {
      const ok = !err && r?.ok;
      if (ok) apply?.();
      setAck((a) => ({ ...a, [group]: ok ? 'ok' : 'err' }));
      ackTimers.current[group] = setTimeout(() => setAck((a) => ({ ...a, [group]: null })), ok ? 2600 : 5000);
    });
  };
  const refreshBgm = useCallback(async () => {
    try { setBgm(await (await fetch('/api/assets', { cache: 'no-store' })).json()); } catch { /* ignore */ }
  }, []);
  useEffect(() => { refreshBgm(); }, [refreshBgm]);
  useEffect(() => {
    const onFail = () => toast('จอใหญ่เล่นเพลงจาก YouTube ไม่ได้ ตอนนี้ใช้เพลงของระบบแทน ลองลิงก์อื่น', 'err');
    socket.on('bgm_failed', onFail);
    return () => { socket.off('bgm_failed', onFail); };
  }, []);
  const saveJoin = (url) => socket.emit('set_join_url', { url }, (res) => {
    if (!res?.ok) { toast('ลิงก์ไม่ถูกต้อง ต้องขึ้นต้นด้วย http:// หรือ https://', 'err'); return; }
    setJoinUrl(res.joinUrl); setQrT(Date.now()); toast('อัปเดต QR บนจอใหญ่แล้ว');
  });
  const setSong = (url) => {
    setYtBusy(true);
    socket.timeout(10000).emit('set_bgm', { url }, (err, r) => {
      setYtBusy(false);
      if (err || !r) { toast('ส่งไม่สำเร็จ ลองใหม่อีกครั้ง', 'err'); return; }
      if (!r.ok) { toast(BGM_ERRORS[r.error] || 'ใช้ลิงก์นี้ไม่ได้', 'err'); return; }
      setYtUrl(''); refreshBgm();
      toast(r.name ? 'จอใหญ่เปลี่ยนเป็นเพลงนี้แล้ว' : 'กลับไปใช้เพลงของระบบแล้ว');
    });
  };
  return (
    <section className="h-sec" aria-labelledby="sec-stage">
      <SecHead id="sec-stage" icon="screen" title="จอใหญ่" />
      {stages > 0
        ? <p className="h-desc">{`เชื่อมต่ออยู่ ${stages} จอ คำสั่งด้านล่างส่งถึงทุกจอทันที`}</p>
        : <p className="h-desc is-warn" role="status"><Icon name="alert" size={18} />ยังไม่มีจอใหญ่เชื่อมต่อ กด “เปิดจอใหญ่” ที่มุมขวาบนก่อน</p>}
      <div className="h-group">
        <div className="h-label"><span><Icon name="qr" size={18} />QR สำหรับเข้าร่วม</span><Ack s={ack.qr} /></div>
        <Segmented fill label="ขนาด QR บนจอใหญ่" value={qr} onChange={(v) => ctl('qr', v, {}, () => setQr(v))}
          options={[{ value: 'qr_small', label: 'มุมจอ' }, { value: 'qr_big', label: 'กลางจอ ขนาดใหญ่' }]} />
      </div>
      <div className="h-group">
        <div className="h-label"><span><Icon name={music === 'music_off' ? 'mute' : 'sound'} size={18} />เพลงบนจอใหญ่</span><Ack s={ack.music} /></div>
        <Segmented fill label="เปิดหรือปิดเพลง" value={music} onChange={(v) => ctl('music', v, {}, () => setMusic(v))}
          options={[{ value: 'music_on', label: 'เปิดเสียง' }, { value: 'music_off', label: 'ปิดเสียง' }]} />
        <label className="h-label" htmlFor="vol"><span>ระดับเสียง</span><span className="tnum">{Math.round(vol * 100)}%</span></label>
        <input id="vol" className="range" type="range" min="0" max="1" step="0.05" value={vol} style={{ '--v': `${vol * 100}%` }}
          onChange={(e) => {
            const v = Number(e.target.value); setVol(v);
            clearTimeout(volTimer.current);
            volTimer.current = setTimeout(() => socket.emit('stage_control', { action: 'volume', value: v }), 120);
          }} />
      </div>
      <div className="h-group">
        <div className="h-label"><span><Icon name="tag" size={18} />ป้ายชื่อบนกระทง</span><Ack s={ack.labels} /></div>
        <Segmented fill label="ป้ายชื่อบนกระทง" value={labels} onChange={(v) => ctl('labels', v, {}, () => setLabels(v))}
          options={[{ value: 'labels_all', label: 'อัตโนมัติ' }, { value: 'labels_near', label: 'เฉพาะลำใกล้' }, { value: 'labels_off', label: 'ซ่อน' }]} />
      </div>
      <div className="h-group">
        <div className="h-label"><span><Icon name="music" size={18} />เพลงจาก YouTube</span></div>
        <div className="h-now">ตอนนี้ <b>{bgm.bgmName || 'เพลงที่ระบบแต่งเอง สไตล์ดนตรีไทย'}</b></div>
        <TextField label="ลิงก์วิดีโอ YouTube" hideLabel value={ytUrl} onChange={(e) => setYtUrl(e.target.value)}
          placeholder="วางลิงก์ YouTube เช่น https://youtu.be/…" inputMode="url" onEnter={() => ytUrl.trim() && setSong(ytUrl.trim())} />
        <div className="h-row">
          <Button size="sm" variant="primary" icon="check" busy={ytBusy} disabled={!ytUrl.trim() || ytBusy} onClick={() => setSong(ytUrl.trim())}>ใช้เพลงนี้</Button>
          {bgm.bgmYoutube && <Button size="sm" variant="quiet" icon="restart" disabled={ytBusy} onClick={() => setSong('')}>ใช้เพลงของระบบ</Button>}
        </div>
        <p className="h-small">จอใหญ่เล่นเฉพาะเสียงของวิดีโอวนซ้ำ ใช้ได้กับวิดีโอสาธารณะที่เจ้าของเปิดให้เล่นนอก YouTube และจอใหญ่ต้องต่ออินเทอร์เน็ต ใช้เฉพาะเพลงที่ได้รับอนุญาตให้เปิดในงาน</p>
      </div>
      <div className="h-group">
        <div className="h-join">
          <TextField label="ลิงก์สำหรับผู้เข้าร่วม ใช้สร้าง QR บนจอใหญ่" value={joinUrl} onChange={(e) => setJoinUrl(e.target.value)}
            placeholder="https://…" onEnter={() => saveJoin(joinUrl.trim())} inputMode="url" />
          <img className="h-qr" alt="QR ปัจจุบัน" src={`/qr.svg?t=${qrT}`} />
        </div>
        <div className="h-row">
          <Button size="sm" variant="primary" icon="check" onClick={() => saveJoin(joinUrl.trim())}>บันทึกลิงก์</Button>
          <Button size="sm" variant="quiet" icon="link" onClick={() => saveJoin(`${location.origin}/`)}>ใช้ลิงก์ของเซิร์ฟเวอร์นี้</Button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- moderation item ---------------- */
function ModItem({ k, removed, onRemove }) {
  const [busy, setBusy] = useState(false);
  const wish = getWish(k.selectedWishId);
  const time = new Date(k.receivedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  return (
    <div className={`h-mod ${removed ? 'removed' : ''}`}>
      <div className="h-thumb">{k.handwritingImageBase64 ? <img alt="" src={k.handwritingImageBase64} /> : <Mark size={28} />}</div>
      <div>
        <b>{k.displayName || 'ไม่มีชื่อ'}</b>
        <span className="meta"><span className="tnum">{time}</span> · {wish ? wish.th : (k.customWish || '')}</span>
        <span className="h-dots">{Object.values(k.colors || {}).map((c, i) => <i key={i} style={{ background: c }} />)}</span>
      </div>
      {k.isHost ? <span className="h-host-tag">พิธีกร</span>
        : <Button size="sm" variant="danger" disabled={removed} busy={busy} onClick={() => { setBusy(true); onRemove(() => setBusy(false)); }}>{removed ? 'นำออกแล้ว' : 'นำออก'}</Button>}
    </div>
  );
}

createRoot(document.getElementById('app')).render(<Root toastAlign="start"><Host /></Root>);
