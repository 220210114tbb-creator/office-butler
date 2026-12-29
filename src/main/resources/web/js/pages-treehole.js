/* =========================================================================
   办公小管家 · 情感树洞（EAP 匿名倾听）  V2.3
   页面形态：真人立绘舞台（assets/treehole/host.jpg）+ 底部对话。
   立绘是"角色本体"，界面层（话题 / 气泡 / 输入栏）浮在她身上。

   V2.3 改的是"她怎么说话"：
     · 顶部状态字随情绪变（在听 / 陪你待一会儿 / 站你这边 / 跟着你高兴）
     · 立绘色温随语气变（安慰更暖、坚定更沉、开心更亮）
     · 开口前的停顿随语气变（安慰时更慢，轻快时更短）
     · 记忆授权：问一次，记什么、看得到、能删
     · 声音：成熟中低音，可试听、可换音色、可调语速、深夜自动降强度
   ========================================================================= */

var PAGES = PAGES || {};

(function () {
  'use strict';

  var AVATAR = 'assets/treehole/host.jpg';
  var PHOTO = 'assets/treehole/host.jpg';

  var TOPICS = [
    { i: '💗', n: '情绪疏导', say: '最近心里有点堵，想说说话。' },
    { i: '😌', n: '压力释放', say: '最近压力有点大，喘不过气。' },
    { i: '💼', n: '职场困惑', say: '工作上有件事，我有点想不通。' },
    { i: '💬', n: '生活烦恼', say: '生活里有些烦心事，不知道跟谁说。' },
    { i: '⭐', n: '更多话题', act: 'more' }
  ];

  var FEELINGS = ['有点累', '很焦虑', '想哭', '很生气', '有点孤单', '觉得自己不够好', '想不明白', '其实今天还不错'];

  var _ctx = null;
  var _el = null;
  var _busy = false;
  var _typing = null;
  var _obs = null;
  var _onResize = null;
  var _voiceOn = true;
  var _sheet = null;
  var _wantHotline = false;
  var _lastTone = 'listen';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function th() {
    var s = Store.s || {};
    if (!s.treehole || typeof s.treehole !== 'object') {
      s.treehole = { msgs: [], moods: [], voice: true, mem: null, rate: 1, night: null, at: Date.now() };
    }
    var t = s.treehole;
    if (!Array.isArray(t.msgs)) t.msgs = [];
    if (!Array.isArray(t.moods)) t.moods = [];
    if (t.mem === undefined) t.mem = null;      // null = 还没问过要不要记
    if (typeof t.rate !== 'number') t.rate = 1;
    return t;
  }

  function save() {
    try { if (Store.save) Store.save(); } catch (e) { }
  }

  /* ------------------------------------------------------------ 顶部状态 */
  var DEFAULT_STATE = '匿名 · 不记名 · 不外传';

  function setState(txt) {
    var el = document.getElementById('thState');
    if (!el) return;
    if (el.textContent === txt) return;
    el.textContent = txt || DEFAULT_STATE;
  }

  function setTone(tone) {
    if (!_el) return;
    _lastTone = tone || 'listen';
    _el.dataset.tone = _lastTone;
  }

  /* ------------------------------------------------------------ 气泡 */
  function bubble(m) {
    var isUser = m.r === 'u';
    var html = '';
    if (isUser) {
      html = '<div class="th-row u"><div class="th-bub u">' + esc(m.t).replace(/\n/g, '<br>') + '</div></div>';
    } else {
      html = '<div class="th-row a">'
        + '<div class="th-ava" style="background-image:url(' + AVATAR + ')"></div>'
        + '<div class="th-bub a">' + esc(m.t).replace(/\n/g, '<br>') + '</div>'
        + '</div>';
    }
    if (m.crisis) {
      html += '<div class="th-crisis">'
        + '<div class="th-crisis-h">现在就可以联系到人</div>'
        + Treehole.HOTLINES.map(function (h) {
          return '<a class="th-hot" href="tel:' + h.tel + '">'
            + '<b>' + esc(h.n) + '</b><i>' + esc(h.t) + '</i>'
            + '<span>' + esc(h.tip) + '</span></a>';
        }).join('')
        + '</div>';
    }
    return html;
  }

  function renderLog() {
    var log = document.getElementById('thLog');
    if (!log) return;
    var msgs = th().msgs;
    log.innerHTML = msgs.map(bubble).join('') + memAskHTML();
    _el.classList.toggle('has-chat', msgs.some(function (m) { return m.r === 'u'; }));
    scrollBottom(true);
  }

  /* 记忆授权：只问一次，问完就消失；选项写进 Store，随时能改 */
  function memAskHTML() {
    var t = th();
    if (t.mem !== null || !t.msgs.length) return '';
    return '<div class="th-memask" id="thMemAsk">'
      + '<i>要不要我记住你聊过的事，下次接着聊？不想记随时能删。</i>'
      + '<div class="th-memask-b">'
      + '<button data-mem="1">记着吧</button>'
      + '<button data-mem="0">不用记</button>'
      + '</div></div>';
  }

  function scrollBottom(instant) {
    var log = document.getElementById('thLog');
    if (!log) return;
    var top = log.scrollHeight;
    if (instant) { log.scrollTop = top; return; }
    try { log.scrollTo({ top: top, behavior: 'smooth' }); } catch (e) { log.scrollTop = top; }
  }

  function showTyping() {
    var log = document.getElementById('thLog');
    if (!log || _typing) return;
    _typing = document.createElement('div');
    _typing.className = 'th-row a th-typing-row';
    _typing.innerHTML = '<div class="th-ava" style="background-image:url(' + AVATAR + ')"></div>'
      + '<div class="th-bub a th-typing"><i></i><i></i><i></i></div>';
    log.appendChild(_typing);
    scrollBottom();
  }

  function hideTyping() {
    if (_typing && _typing.parentNode) _typing.parentNode.removeChild(_typing);
    _typing = null;
  }

  /* ------------------------------------------------------------ 说话 */
  function setSpeakingUI(on) {
    if (!_el) return;
    _el.classList.toggle('speaking', !!on);
  }

  function say(text, opt) {
    opt = opt || {};
    var m = { r: 'a', t: text, at: Date.now() };
    if (opt.crisis) m.crisis = 1;
    th().msgs.push(m);
    if (th().msgs.length > 120) th().msgs = th().msgs.slice(-120);
    save();
    hideTyping();
    renderLog();
    if (opt.tone) setTone(opt.tone);
    if (opt.state) setState(opt.state);
    if (_voiceOn) Treehole.speak(text, { tone: opt.tone || _lastTone });
  }

  /* 记住"上次聊到谁 / 什么状态"，只存标签，不存原话 */
  function touchMem(res) {
    var t = th();
    if (!t.mem || !t.mem.on) return;
    if (res.primary) t.mem.last = res.primary;
    if (res.type && ['calm', 'neutral', 'positive'].indexOf(res.type) < 0) t.mem.mood = res.type;
    t.mem.at = Date.now();
    save();
  }

  /* ------------------------------------------------------------ 发送 */
  function send(text) {
    text = String(text || '').trim();
    if (!text || _busy) return;
    var input = document.getElementById('thInput');
    if (input) { input.value = ''; }

    th().msgs.push({ r: 'u', t: text, at: Date.now() });
    if (_el) _el.classList.add('has-chat');
    save();
    renderLog();

    _busy = true;
    setTimeout(function () { if (!_el) return; showTyping(); scrollBottom(); }, 200);

    // 开口前的停顿：安慰类更慢，轻快类更快；再叠一层"字数越多读得越久"
    var base = { comfort: 900, listen: 700, warm: 640, firm: 700, happy: 500, serious: 760 }[_lastTone] || 700;
    var wait = base + Math.min(1200, text.length * 38);

    setTimeout(function () {
      if (!_el) { _busy = false; return; }
      var res = Treehole.reply(text, _ctx);
      if (res.mood) {
        var moods = th().moods;
        moods.push({ mood: res.type || res.mood, at: Date.now() });
        if (moods.length > 60) th().moods = moods.slice(-60);
      }
      _busy = false;
      touchMem(res);
      say(res.text, {
        crisis: res.hotline || res.risk === 2,
        tone: res.tone,
        state: res.state
      });
    }, wait);
  }

  /* ------------------------------------------------------------ 语音输入 */
  function startVoice() {
    var mic = document.getElementById('thMic');
    if (Treehole.listening()) { Treehole.stopListen(); return; }
    if (!Treehole.asrSupported()) {
      toast('这个设备不支持语音识别，用键盘跟我说也一样');
      return;
    }
    Treehole.stopSpeak();
    var input = document.getElementById('thInput');
    var ok = Treehole.listen({
      onStart: function () {
        _el.classList.add('listening');
        if (mic) mic.classList.add('on');
        if (input) input.placeholder = '我在听，你说…';
      },
      onPartial: function (t) { if (input) input.value = t; },
      onFinal: function (t) {
        if (input) input.value = t;
        _el.classList.remove('listening');
        if (mic) mic.classList.remove('on');
        if (input) input.placeholder = '和知姐聊聊…';
        if (t) send(t);
      },
      onError: function (err) {
        _el.classList.remove('listening');
        if (mic) mic.classList.remove('on');
        if (input) input.placeholder = '和知姐聊聊…';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          toast('麦克风没被允许，可以在浏览器地址栏里打开权限');
        } else if (err === 'no-speech') {
          toast('没听到声音，再试一次？');
        } else if (err !== 'aborted') {
          toast('语音没识别出来，先打字也可以');
        }
      },
      onEnd: function () {
        _el.classList.remove('listening');
        if (mic) mic.classList.remove('on');
        if (input) input.placeholder = '和知姐聊聊…';
      }
    });
    if (!ok && mic) mic.classList.remove('on');
  }

  /* ------------------------------------------------------------ 轻提示 */
  var _toastT = null;
  function toast(t) {
    var box = document.getElementById('thToast');
    if (!box) return;
    box.textContent = t;
    box.classList.add('on');
    clearTimeout(_toastT);
    _toastT = setTimeout(function () { box.classList.remove('on'); }, 2400);
  }

  /* ------------------------------------------------------------ 面板 */
  function openSheet() {
    if (_sheet) return;
    var t = th();
    var vSw = _voiceOn ? 'on' : '';
    var mSw = (t.mem && t.mem.on) ? 'on' : '';
    var nSw = Treehole.night() ? 'on' : '';

    var vs = (Treehole.voices ? Treehole.voices() : []).slice(0, 5);
    var vList = vs.length
      ? vs.map(function (v, i) {
        var lb = Treehole.voiceLabel ? Treehole.voiceLabel(v.name) : { label: v.name, note: '' };
        return '<button class="th-vname' + (i === 0 ? ' sel' : '') + '" data-v="' + esc(v.name) + '">'
          + esc(lb.label) + '<em>' + esc(lb.note) + '</em><i>试听</i></button>';
      }).join('')
      : '<span class="th-vnone">这台设备没有可用的中文语音，文字照常</span>';

    var rateBtns = [[0.9, '慢'], [1, '标准'], [1.08, '稍快']].map(function (r) {
      return '<button class="th-rate' + (Math.abs((t.rate || 1) - r[0]) < 0.01 ? ' sel' : '')
        + '" data-rate="' + r[0] + '">' + r[1] + '</button>';
    }).join('');

    var memLine = (t.mem && t.mem.on && t.mem.last)
      ? '上次记着的是：' + esc(t.mem.last) + '（' + new Date(t.mem.at || Date.now()).getMonth() + 1 + '月）'
      : (t.mem && t.mem.on ? '还没记下什么' : '没有开启记忆');

    _sheet = document.createElement('div');
    _sheet.className = 'th-sheet-mask';
    _sheet.innerHTML = '<div class="th-sheet">'
      + '<div class="th-sheet-bar"></div>'
      + '<div class="th-sheet-t">关于知遥</div>'
      + '<p class="th-sheet-p">她不是客服，也不是心理医生。她就是坐在这儿听的人：不诊断、不给用药建议、不打听你的姓名部门和工号。</p>'
      + '<p class="th-sheet-p">如果聊到让你很危险的地方，她会给专业渠道，也会说清楚：这种情况不会替你保密到"什么都不说"，只按安全例外流程交给能真正帮到你的人。</p>'

      + '<div class="th-sec">声音</div>'
      + '<div class="th-vlist">' + vList + '</div>'
      + '<div class="th-vrow"><span>语速</span><div class="th-ratebox">' + rateBtns + '</div></div>'
      + '<div class="th-vrow"><span>深夜模式（自动放轻）</span><button class="th-switch ' + nSw + '" id="thNightSw"><i></i></button></div>'
      + '<div class="th-sec">记忆</div>'
      + '<div class="th-vrow"><span>记住聊过的事</span><button class="th-switch ' + mSw + '" id="thMemSw"><i></i></button></div>'
      + '<div class="th-memline">' + memLine + '</div>'
      + '<div class="th-vrow"><span>清空这段对话</span><button class="th-sheet-btn" id="thClear">清空</button></div>'

      + '<button class="th-sheet-ok" id="thSheetOk">知道了</button>'
      + '</div>';
    _el.appendChild(_sheet);

    _sheet.addEventListener('click', function (e) {
      if (e.target === _sheet) closeSheet();
    });
    _sheet.querySelector('#thSheetOk').onclick = closeSheet;

    var memSw = _sheet.querySelector('#thMemSw');
    memSw.onclick = function () {
      var on = !(th().mem && th().mem.on);
      th().mem = on ? { on: true, last: '', mood: '', at: Date.now() } : { on: false };
      this.classList.toggle('on', on);
      save();
      _sheet.querySelector('.th-memline').textContent = on ? '还没记下什么' : '没有开启记忆';
      renderLog();
    };

    _sheet.querySelector('#thNightSw').onclick = function () {
      var on = !Treehole.night();
      Treehole.setNight(on);
      this.classList.toggle('on', on);
      toast(on ? '深夜模式开了，她会说得更轻一些' : '已关闭深夜模式');
    };

    Array.prototype.forEach.call(_sheet.querySelectorAll('.th-rate'), function (b) {
      b.onclick = function () {
        var r = +b.dataset.rate;
        th().rate = r;
        Treehole.setRate(r);
        save();
        Array.prototype.forEach.call(_sheet.querySelectorAll('.th-rate'), function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
      };
    });

    Array.prototype.forEach.call(_sheet.querySelectorAll('.th-vname'), function (b) {
      b.onclick = function () {
        Array.prototype.forEach.call(_sheet.querySelectorAll('.th-vname'), function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        Treehole.setVoice(b.dataset.v);
        Treehole.preview(b.dataset.v);
      };
    });

    _sheet.querySelector('#thClear').onclick = function () {
      th().msgs = [];
      th().moods = [];
      if (th().mem && th().mem.on) th().mem = { on: true, last: '', mood: '', at: Date.now() };
      _ctx = Treehole.newCtx({ longMem: th().mem });
      save();
      closeSheet();
      greet();
      toast('已经清空了，我们重新开始');
    };
  }

  function closeSheet() {
    if (_sheet && _sheet.parentNode) _sheet.parentNode.removeChild(_sheet);
    _sheet = null;
  }

  /* ------------------------------------------------------------ 开场 */
  function greet() {
    var t = th();
    var mem = (t.mem && t.mem.on && t.mem.last) ? t.mem : null;
    var text = Treehole.openLine(mem);
    t.msgs.push({ r: 'a', t: text, at: Date.now(), hi: 1 });
    save();
    renderLog();
    if (_voiceOn) {
      setTimeout(function () { if (_el) Treehole.speak(text, { tone: 'warm' }); }, 420);
    }
  }

  /* ------------------------------------------------------------ 页面 */
  PAGES.treehole = {
    tab: false,
    view(sub, q) {
      var st = th();
      _wantHotline = !!(q && q.tab === 'hotline');
      _voiceOn = st.voice !== false;
      _ctx = Treehole.newCtx({ longMem: st.mem });

      var topics = TOPICS.map(function (x, i) {
        return '<button class="th-topic" data-i="' + i + '">'
          + '<span class="ti">' + x.i + '</span>' + x.n + '</button>';
      }).join('');

      return {
        tab: false,
        html: `
        <div class="page no-tab th-page" id="thPage" data-tone="listen">
          <div class="th-bleed">
            <div class="th-photo" style="background-image:url(${PHOTO})"></div>
            <div class="th-scrim"></div>
            <div class="th-glow"></div>
          </div>

          <div class="th-top">
            <button class="th-back" data-act="back" aria-label="返回">
              <svg viewBox="0 0 24 24" width="19" height="19"><path d="M15 4L7 12l8 8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <div class="th-title">
              <b>情感树洞</b>
              <span><i class="th-dot"></i><em id="thState">匿名 · 不记名 · 不外传</em></span>
            </div>
            <div class="th-eq"><i></i><i></i><i></i><i></i></div>
            <button class="th-icbtn" id="thMore" aria-label="更多">
              <svg viewBox="0 0 24 24" width="18" height="18"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg>
            </button>
          </div>

          <div class="th-pill">
            <span class="th-heart">
              <svg viewBox="0 0 24 24" width="15" height="15"><path d="M12 20s-7-4.4-7-9.1A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.9C19 15.6 12 20 12 20z" fill="currentColor"/></svg>
            </span>
            <div class="th-pill-t"><b>知遥在这儿</b><i>不用把话说漂亮，想到哪儿说到哪儿</i></div>
          </div>

          <div class="th-topics" id="thTopics">${topics}</div>

          <div class="th-log" id="thLog"></div>

          <div class="th-composer" id="thComposer">
            <button class="th-tool" id="thFeel" aria-label="说说感受">
              <svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="9" cy="10" r="1.1" fill="currentColor"/><circle cx="15" cy="10" r="1.1" fill="currentColor"/><path d="M8.4 14.4a4.2 4.2 0 0 0 7.2 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
            </button>
            <button class="th-tool th-mic" id="thMic" aria-label="语音输入">
              <svg viewBox="0 0 24 24" width="20" height="20"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 11.5a6 6 0 0 0 12 0M12 18v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            </button>
            <div class="th-inwrap">
              <input id="thInput" type="text" placeholder="和知姐聊聊…" autocomplete="off">
              <div class="th-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
            </div>
            <button class="th-send" id="thSend" aria-label="发送">
              <svg viewBox="0 0 24 24" width="19" height="19"><path d="M4 12l15-7-5.6 15-2.6-5.6L4 12z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>
            </button>
          </div>

          <div class="th-feel" id="thFeelRow">
            ${FEELINGS.map(function (f) { return '<button class="th-feel-c">' + f + '</button>'; }).join('')}
          </div>

          <div class="th-toast" id="thToast"></div>
        </div>`,
        mount: mount
      };
    }
  };

  /* ------------------------------------------------------------ 挂载 */
  function mount() {
    _el = document.getElementById('thPage');
    if (!_el || !window.Treehole) return;

    var app = document.getElementById('app');
    function fit() {
      if (!_el || !app) return;
      _el.style.height = Math.max(420, app.clientHeight) + 'px';
    }
    fit();
    _onResize = function () { fit(); scrollBottom(true); };
    window.addEventListener('resize', _onResize);

    Treehole.onState(setSpeakingUI);
    Treehole.ensureVoices();
    _voiceOn = th().voice !== false;
    Treehole.setRate(th().rate || 1);
    if (th().night !== null && th().night !== undefined) Treehole.setNight(!!th().night);

    if (!th().msgs.length) greet();
    else renderLog();

    if (_wantHotline) {
      setTimeout(function () {
        say('如果你现在就想找个人说话，下面这几个渠道都能立刻接通，不用报名字，也不用提公司的事。',
          { crisis: true, tone: 'serious', state: '认真跟你说件事' });
      }, 700);
    }

    var input = document.getElementById('thInput');
    var sendBtn = document.getElementById('thSend');
    var topics = document.getElementById('thTopics');
    var feelRow = document.getElementById('thFeelRow');

    sendBtn.addEventListener('click', function () { send(input.value); });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
    });

    input.addEventListener('focus', function () {
      if (Treehole.speaking()) Treehole.stopSpeak();
    });

    topics.addEventListener('click', function (e) {
      var b = e.target.closest('.th-topic');
      if (!b) return;
      var t = TOPICS[+b.dataset.i];
      if (!t) return;
      if (t.act === 'more') { openSheet(); return; }
      send(t.say);
    });

    // 记忆授权（动态节点，用事件委托）
    _el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mem]');
      if (!b) return;
      var on = b.dataset.mem === '1';
      th().mem = on ? { on: true, last: '', mood: '', at: Date.now() } : { on: false };
      save();
      renderLog();
      toast(on ? '好，我会记着，随时可以删' : '好，那就聊完就散');
    });

    document.getElementById('thMore').addEventListener('click', openSheet);
    document.getElementById('thMic').addEventListener('click', startVoice);

    document.getElementById('thFeel').addEventListener('click', function () {
      _el.classList.toggle('feel-on');
      scrollBottom(true);
    });

    feelRow.addEventListener('click', function (e) {
      var b = e.target.closest('.th-feel-c');
      if (!b) return;
      _el.classList.remove('feel-on');
      send(b.textContent);
    });

    _el.querySelector('.th-bleed').addEventListener('click', function () {
      if (Treehole.speaking()) { Treehole.stopSpeak(); return; }
      _el.classList.toggle('focus-photo');
    });

    if (app) {
      _obs = new MutationObserver(function () {
        if (!document.getElementById('thPage')) cleanup();
      });
      _obs.observe(app, { childList: true });
    }
    setTimeout(function () { scrollBottom(true); }, 60);
  }

  function cleanup() {
    try { Treehole.stopSpeak(); } catch (e) { }
    try { Treehole.stopListen(); } catch (e) { }
    hideTyping();
    if (_obs) { _obs.disconnect(); _obs = null; }
    if (_onResize) { window.removeEventListener('resize', _onResize); _onResize = null; }
    clearTimeout(_toastT);
    _el = null;
    _sheet = null;
    _busy = false;
  }
})();
