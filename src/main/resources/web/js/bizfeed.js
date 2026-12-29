/* =========================================================================
   办公小管家 · 业务事件聚合（消息中心 / 未读红点 / 全局搜索共用）
   -------------------------------------------------------------------------
   以前消息中心是本地假数据，和审批/公告/工单完全无关。
   这里把「待我审批 / 公告待确认 / 我发起的 / 工单进行中 / 今日预约 /
   食堂订单 / 机器人任务」聚合成一条时间线，每条都带深链，点进去就是详情页。
   ========================================================================= */

const BizFeed = {
  items: [],
  unreadCount: 0,
  actionCount: 0,
  loadedAt: 0,
  _loading: null,

  /** 统一重算计数：页头、分组、tab 红点永远用同一份数据，不会再出现 9 / 10 打架 */
  _recount() {
    this.unreadCount = this.items.filter(i => i.unread).length;
    this.actionCount = this.items.filter(i => i.action).length;
  },

  /** 拉取并归一化（离线自动回退到 LocalBiz，结构一致） */
  async load(force) {
    if (!force && Date.now() - this.loadedAt < 15000 && this.items.length) return this.items;
    if (this._loading) return this._loading;

    this._loading = (async () => {
      const out = [];

      // 1) 待办聚合（审批 / 公告确认 / 我发起的 / 工单 / 预约）
      let todo = null;
      try { todo = await Biz.todo(); } catch (e) { todo = null; }

      if (todo && todo.groups) {
        todo.groups.forEach(g => {
          // 只有「要我做点什么」的组才算待办（公告确认 / 待我审批）；
          // 我发起的、工单进行中、今日预约属于进度通知，不该刷进待办列表。
          const action = /待我审批|公告待确认/.test(g.name);
          (g.items || []).forEach(it => {
            const type = /审批/.test(g.name) ? '审批'
              : /公告/.test(g.name) ? '公告'
              : /工单/.test(g.name) ? '工单'
              : /预约/.test(g.name) ? '预约' : '系统';
            out.push({
              id: 'todo:' + it.id,
              type,
              icon: it.icon || '🔔',
              title: it.title,
              body: it.sub || '',
              time: '今天',
              tag: g.name,
              action,
              unread: action,
              to: it.to || '',
              tone: it.tone || 'gray'
            });
          });
        });
      }

      // 2) 公告（未读的单独列出，即使不要求确认）
      try {
        const nl = await Biz.noticeList('all');
        (nl.items || []).slice(0, 6).forEach(n => {
          if (n.read) return;
          if (out.some(x => x.to === '/notice/' + n.id)) return;
          out.push({
            id: 'notice:' + n.id,
            type: '公告',
            icon: n.cat === '紧急' ? '🚨' : '📢',
            title: n.title,
            body: `${n.cat} · ${n.author} · ${n.dept || '全公司'}`,
            time: n.date || '今天',
            tag: '公司公告',
            action: false,
            unread: true,
            to: '/notice/' + n.id,
            tone: 'blue'
          });
        });
      } catch (e) { }

      // 3) 食堂订单状态（最近 3 单）
      try {
        const orders = (Store.s.foodOrders || []).slice(0, 3);
        orders.forEach(o => {
          out.push({
            id: 'food:' + (o.id || o.no),
            type: '食堂',
            icon: '🍱',
            title: `餐品${o.state || '已下单'}：${(o.lines || []).slice(0, 2).map(l => l.name).join('、') || '食堂订单'}`,
            body: `合计 ${U.money(o.total || 0)} · 取餐码 ${o.code || '----'}`,
            time: o.time || '刚刚',
            tag: '食堂订单',
            action: false,
            unread: false,
            to: '/food/orders',
            tone: 'orange'
          });
        });
      } catch (e) { }

      // 4) 机器人任务
      try {
        (Store.s.robots || []).forEach(r => {
          if (!r.task) return;
          out.push({
            id: 'robot:' + r.id,
            type: '机器人',
            icon: '🤖',
            title: `${r.name} 正在执行：${r.task}`,
            body: `电量 ${r.battery}% · 预计 ${r.eta || 5} 分钟送达`,
            time: '进行中',
            tag: '机器人',
            action: false,
            unread: false,
            to: '/robot',
            tone: 'green'
          });
        });
      } catch (e) { }

      this.items = out;
      this._recount();
      this.loadedAt = Date.now();
      return out;
    })();

    try { return await this._loading; } finally { this._loading = null; }
  },

  /** 未读数（给底部 tab 红点用） */
  unread() { return this.unreadCount; },

  /** 待我处理的条数（页头文案用） */
  action() { return this.actionCount; },

  /**
   * 业务动作（提交审批 / 预约 / 工单）之后同步一次：
   * 重新聚合待办并刷新底部红点，避免"刚提交完，红点还是旧的"。
   */
  refresh() {
    return this.load(true)
      .then(() => { try { syncMsgDot(); } catch (e) { } })
      .catch(() => { });
  },

  types() {
    const set = [];
    this.items.forEach(i => { if (!set.includes(i.type)) set.push(i.type); });
    return ['全部'].concat(set);
  },

  list(filter) {
    if (!filter || filter === '全部') return this.items;
    if (filter === '未读') return this.items.filter(i => i.unread);
    if (filter === '待办') return this.items.filter(i => i.action);
    return this.items.filter(i => i.type === filter);
  },

  /** 标记单条已读（同时同步到底层业务对象，避免刷新又变未读） */
  async markRead(item) {
    if (!item) return;
    const noticeConfirm = item.id.startsWith('notice:') || item.tag === '公告待确认';
    item.unread = false;
    // 公告确认类的待办，读完就算处理完，从待办计数里摘掉；
    // 审批/工单只是"看过了"，还要本人去办，action 保持 true
    if (item.action) item.done = true;
    if (noticeConfirm) item.action = false;
    this._recount();
    // 公告确认
    if (item.id.startsWith('notice:')) {
      const id = item.id.slice(7);
      try { await Biz.noticeConfirm(id); } catch (e) { }
    } else if (item.tag === '公告待确认' && item.id.startsWith('todo:')) {
      // 待办里的公告 id 是 todo:xxx，要还原成公告 id 才能真正落库，
      // 否则刷新后又冒出来。
      const id = item.id.slice(5);
      try { await Biz.noticeConfirm(id); } catch (e) { }
    }
  },

  /** 全部已读 */
  async markAll() {
    this.items.forEach(i => { i.unread = false; i.done = true; });
    this._recount();
    try {
      const nl = await Biz.noticeList('all');
      for (const n of (nl.items || [])) {
        if (!n.read) await Biz.noticeConfirm(n.id);
      }
    } catch (e) { }
  }
};

/** 更新底部两个页签的红点：待办=要我做（带数字），消息=告知（蓝点，不进数字） */
function syncMsgDot() {
  const todoDot = document.querySelector('.tab[data-tab="todo"] .dot');
  if (todoDot) {
    const n = BizFeed.actionCount || 0;
    todoDot.classList.add('num');
    todoDot.textContent = n > 9 ? '9+' : (n || '');
    todoDot.style.display = n > 0 ? '' : 'none';
  }
  const msgDot = document.querySelector('.tab[data-tab="msg"] .dot');
  if (msgDot) {
    const n = (BizFeed.items || []).filter(i => i.unread && !i.action).length;
    msgDot.classList.add('blue');
    msgDot.style.display = n > 0 ? '' : 'none';
  }
}

/** 启动时预热一次（不阻塞首屏） */
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    setTimeout(() => {
      BizFeed.load().then(() => {
        syncMsgDot();
        if (location.hash.indexOf('/messages') >= 0) App.refresh(true);
      }).catch(() => { });
    }, 1200);
  });
}
