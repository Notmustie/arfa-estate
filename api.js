/* Talks to the database. Every rule about who may do what is enforced by the database, not here. */
window.ArfaApi = function (cfg) {
  const sb = window.supabase.createClient(cfg.url, cfg.key);
  const ok = async q => { const { data, error } = await q; if (error) throw error; return data; };
  const PLOT = 'plot_id,address,plot_no,block,area_m2,density,plot_group,land_use,status,current_owner,phone,owner_since,agreed_price,paid,balance,settled,beacons,sides,outline,note,needs_review,sheet_history,road_id,density_override,reserved_for,for_sale,disputed,dispute_reason';
  // the server hands out rows in pages
  const all = async make => { const out = []; for (let i = 0; ; i += 1000) { const r = await ok(make().range(i, i + 999)); out.push(...r); if (r.length < 1000) return out; } };
  const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  const inParts = async (ids, make) => (await Promise.all(chunks(ids, 100).map(c => ok(make(c))))).flat();
  return {
    demo: false,
    onAuth: f => sb.auth.onAuthStateChange((e, s) => setTimeout(() => f(e, s && s.user), 0)),
    signIn: async (email, password) => { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; },
    signUp: async (full_name, email, password) => { const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name } } }); if (error) throw error; return !!data.session; },
    signOut: () => sb.auth.signOut(),
    changePassword: async password => { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; },
    me: async id => (await ok(sb.from('profiles').select('id,full_name,role,active').eq('id', id)))[0],
    lists: async () => { const [blocks, roads, groups, bands] = await Promise.all([
      ok(sb.from('blocks').select('code,density')), ok(sb.from('roads').select('id,code,name')), ok(sb.from('plot_groups').select('name').order('sort')), ok(sb.from('density_bands').select('name').order('sort'))]);
      return { blocks, roads, groups: groups.map(g => g.name), bands: bands.map(b => b.name) }; },
    plots: () => all(() => sb.from('plot_details').select(PLOT).order('plot_id')),
    plotsById: ids => inParts(ids, c => sb.from('plot_details').select(PLOT).in('plot_id', c)),
    save: (ids, changes) => ok(sb.rpc('save_plots', { p_plots: ids, p_changes: changes })),
    chain: ids => inParts(ids, c => sb.from('ownership_chain').select('plot_id,ownership_id,start_date,end_date,acquired,owners').in('plot_id', c)),
    payments: async id => (await ok(sb.from('transactions').select('id,paid_on,amount,kind,receipt_no,cancelled_at,ownerships!inner(plot_id)').eq('ownerships.plot_id', id).order('paid_on', { nullsFirst: true }))),
    requests: () => all(() => sb.from('change_requests').select('id,plot_id,changes,reason,state,asked_by,asked_at,decided_by,decided_at,decision_note').not('plot_id', 'is', null).order('id', { ascending: false })),
    ask: async (plot_id, changes, reason) => ok(sb.from('change_requests').insert({ plot_id, changes, reason })),
    decide: (id, approve, note) => ok(sb.rpc('decide_request', { request_id: id, approve, note: note || null })),
    history: id => ok(sb.from('change_log').select('at,who,before,after').eq('table_name', 'plots').eq('record', id).order('at', { ascending: false }).limit(20)),
    people: () => ok(sb.from('profiles').select('id,full_name,email,role,active,created_at').order('created_at')),
    setPerson: async (id, patch) => { const r = await ok(sb.from('profiles').update(patch).eq('id', id).select('id')); if (!r.length) throw new Error('Only an admin can change accounts'); },
    logReport: ids => ok(sb.from('report_log').insert(ids.map(plot_id => ({ plot_id })))),
  };
};
