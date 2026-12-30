/* Talks to the database. Every rule about who may do what is enforced by the database, not here. */
window.ArfaApi = function (cfg) {
  const sb = window.supabase.createClient(cfg.url, cfg.key);
  const ok = async q => { const { data, error } = await q; if (error) throw error; return data; };
  const PLOT = 'plot_id,address,plot_no,block,area_m2,density,plot_group,land_use,status,current_owner,phone,owner_since,agreed_price,paid,balance,settled,beacons,sides,outline,note,needs_review,sheet_history,road_id,density_override,reserved_for,for_sale,disputed,dispute_reason,previous_owners,sale_beneficiary,ownership_note,kadgis_status,kadgis_date,kdl_number,cofo_status,cofo_number,cofo_date,cofo_collected';
  // the server hands out rows in pages
  const all = async make => { const out = []; for (let i = 0; ; i += 1000) { const r = await ok(make().range(i, i + 999)); out.push(...r); if (r.length < 1000) return out; } };
  const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  const inParts = async (ids, make) => (await Promise.all(chunks(ids, 100).map(c => ok(make(c))))).flat();
  return {
    demo: false,
    onAuth: f => sb.auth.onAuthStateChange((e, s) => setTimeout(() => f(e, s && s.user), 0)),
    signIn: async (who, password) => { let email = who;
      if (!who.includes('@')) { email = await ok(sb.rpc('login_email', { p_username: who, p_password: password })); if (!email) throw new Error('Invalid login credentials'); }
      const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; },
    signUp: async (full_name, username, email, password) => { const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name, username: username.toLowerCase() } } }); if (error) throw error; return !!data.session; },
    signOut: async () => { try { await sb.rpc('note_visit', { p_what: 'Signed out' }) } catch (_) {} return sb.auth.signOut(); },
    visit: () => ok(sb.rpc('note_visit', { p_what: 'Opened the app' })),
    changePassword: async password => { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; },
    me: async id => (await ok(sb.from('profiles').select('id,full_name,role,active').eq('id', id)))[0],
    lists: async () => { const [blocks, roads, groups, bands] = await Promise.all([
      ok(sb.from('blocks').select('code,density')), ok(sb.from('roads').select('id,code,name')), ok(sb.from('plot_groups').select('name').order('sort')), ok(sb.from('density_bands').select('name').order('sort'))]);
      return { blocks, roads, groups: groups.map(g => g.name), bands: bands.map(b => b.name) }; },
    plots: () => all(() => sb.from('plot_details').select(PLOT).order('plot_id')),
    plotsById: ids => inParts(ids, c => sb.from('plot_details').select(PLOT).in('plot_id', c)),
    save: (ids, changes) => ok(sb.rpc('save_plots', { p_plots: ids, p_changes: changes })),
    chain: ids => inParts(ids, c => sb.from('ownership_chain').select('plot_id,ownership_id,start_date,end_date,acquired,agreed_price,reference_no,owners').in('plot_id', c)),
    payments: async id => (await ok(sb.from('transactions').select('id,paid_on,amount,kind,receipt_no,cancelled_at,ownerships!inner(plot_id)').eq('ownerships.plot_id', id).order('paid_on', { nullsFirst: true }))),
    // sales page
    owners: () => all(() => sb.from('owners').select('id,kind,name,contact_person,phone,phone2,email,address,permanent_address,next_of_kin,next_of_kin_phone').order('id')),
    holdings: () => all(() => sb.from('ownership_owners').select('ownership_id,owner_id,ownerships(plot_id,end_date)').order('ownership_id').order('owner_id')),
    allPayments: () => all(() => sb.from('transactions').select('id,ownership_id,paid_on,amount,kind,method,receipt_no,note,cancelled_at,cancel_reason,ownerships(plot_id)').order('id')),
    ownerReport: id => ok(sb.rpc('owner_report', { p_owner: id })),
    recordSale: s => ok(sb.rpc('record_sale', { p_plot: s.plot, p_owners: s.owners, p_new_owners: s.fresh, p_how: s.how, p_date: s.date, p_price: s.price, p_reference: s.ref, p_paid: s.paid, p_method: s.method, p_receipt: s.receipt, p_commission: s.commission, p_processing: s.processing })),
    deductions: () => all(() => sb.from('sale_deductions').select('ownership_id,commission,processing,seller,ownerships(plot_id,start_date,agreed_price)').order('ownership_id')),
    rates: async () => (await ok(sb.from('sale_rates').select('commission_pct,processing_pct')))[0],
    saveRates: r => ok(sb.from('sale_rates').update(r).eq('name', 'standard')),
    saveIds: (id, nin, passport) => ok(sb.rpc('save_owner_ids', { p_owner: id, p_nin: nin, p_passport: passport })),
    saveLand: l => ok(sb.rpc('save_land_record', { p_plot: l.plot, p_kadgis_status: l.kadgis_status, p_kadgis_date: l.kadgis_date, p_kdl: l.kdl_number, p_cofo_status: l.cofo_status, p_cofo_number: l.cofo_number, p_cofo_date: l.cofo_date, p_collected: l.cofo_collected })),
    editSale: s => ok(sb.rpc('edit_sale', { p_plot: s.plot, p_price: s.price, p_reference: s.ref, p_settled: s.settled, p_commission: s.commission, p_processing: s.processing })),
    addPayment: t => ok(sb.rpc('add_payment', { p_plot: t.plot, p_date: t.date, p_amount: t.amount, p_kind: t.kind, p_method: t.method, p_receipt: t.receipt, p_note: t.note })),
    cancelPayment: (id, why) => ok(sb.rpc('cancel_payment', { p_id: id, p_reason: why })),
    undoSale: plot => ok(sb.rpc('undo_sale', { p_plot: plot })),
    joinOwners: (keep, other) => ok(sb.rpc('join_owners', { p_keep: keep, p_other: other })),
    saveOwner: async (id, patch) => { const r = await ok(sb.from('owners').update(patch).eq('id', id).select('id')); if (!r.length) throw new Error('Only an admin can change owners'); },
    removeOwner: async id => { const r = await ok(sb.from('owners').delete().eq('id', id).select('id')); if (!r.length) throw new Error('Only an admin can remove owners'); },
    logOwnerReport: owner_id => ok(sb.from('report_log').insert({ owner_id })),
    requests: () => all(() => sb.from('change_requests').select('id,plot_id,changes,reason,state,asked_by,asked_at,decided_by,decided_at,decision_note').not('plot_id', 'is', null).order('id', { ascending: false })),
    ask: async (plot_id, changes, reason) => ok(sb.from('change_requests').insert({ plot_id, changes, reason })),
    decide: (id, approve, note) => ok(sb.rpc('decide_request', { request_id: id, approve, note: note || null })),
    history: id => ok(sb.from('change_log').select('at,who,before,after').eq('table_name', 'plots').eq('record', id).order('at', { ascending: false }).limit(20)),
    people: async () => { const [L, seen] = await Promise.all([ok(sb.from('profiles').select('id,full_name,username,email,role,active,created_at,removed_at').order('created_at')), ok(sb.from('last_seen').select('who,at'))]);
      const at = Object.fromEntries(seen.map(s => [s.who, s.at])); return L.map(p => ({ ...p, seen: at[p.id] })); },
    removePerson: id => ok(sb.rpc('remove_person', { p_id: id })),
    activity: ({ who, area, from, to, start, size }) => { let q = sb.from('activity').select('id,at,who,area,table_name,record,action,before,after');
      if (who) q = q.or(`who.eq.${who},and(table_name.eq.profiles,record.eq.${who})`); if (area) q = q.eq('area', area); if (from) q = q.gte('at', from); if (to) q = q.lt('at', to);
      return ok(q.order('at', { ascending: false }).order('id', { ascending: false }).range(start, start + size - 1)); },
    setPerson: async (id, patch) => { const r = await ok(sb.from('profiles').update(patch).eq('id', id).select('id')); if (!r.length) throw new Error('Only an admin can change accounts'); },
    logReport: (ids, kind = 'Report') => ok(sb.from('report_log').insert(ids.map(plot_id => ({ plot_id, kind })))),
  };
};
