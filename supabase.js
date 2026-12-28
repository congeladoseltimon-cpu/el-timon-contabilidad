/* Configuración pública del proyecto. Nunca incluir service_role ni claves secretas. */
(function () {
  "use strict";
  var URL = "https://tkvbxiebgnblbcyedpqk.supabase.co";
  var KEY = "sb_publishable_NcnV01PjZRz23h6QXevdtg_5pXOOX0R";
  var client = null;
  function getClient() {
    if (!client) {
      if (!window.supabase || !window.supabase.createClient) throw new Error("No se pudo cargar Supabase. Comprueba la conexión a Internet.");
      client = window.supabase.createClient(URL, KEY, {
        auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:false, storageKey:"el-timon-contabilidad-auth-v1" }
      });
    }
    return client;
  }
  async function result(query) {
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function" && query.abortSignal) {
      query = query.abortSignal(AbortSignal.timeout(20000));
    }
    var r = await query;
    if (r.error) throw r.error;
    return r.data;
  }
  window.ElTimonDB = {
    async session() {
      var r = await getClient().auth.getSession();
      if (r.error) throw r.error;
      return r.data.session;
    },
    async user() {
      var r = await getClient().auth.getUser();
      if (r.error) throw r.error;
      return r.data.user;
    },
    async login(email,password) {
      var r = await getClient().auth.signInWithPassword({email:email,password:password});
      if (r.error) throw r.error;
      return r.data.user;
    },
    async logout() {
      var r = await getClient().auth.signOut({scope:"local"});
      if (r.error) throw r.error;
    },
    onAuth(callback) {
      return getClient().auth.onAuthStateChange(function(event,session){
        setTimeout(function(){callback(event,session);},0);
      });
    },
    revision(userId) {
      return result(getClient().from("contabilidad").select("revision").eq("usuario_id",userId).maybeSingle());
    },
    read(userId) {
      return result(getClient().from("contabilidad").select("datos,revision,actualizado_en").eq("usuario_id",userId).maybeSingle());
    },
    insert(userId,data) {
      return result(getClient().from("contabilidad").insert({usuario_id:userId,datos:data}).select("datos,revision,actualizado_en").single());
    },
    update(userId,revision,data) {
      return result(getClient().from("contabilidad").update({datos:data}).eq("usuario_id",userId).eq("revision",revision).select("datos,revision,actualizado_en").maybeSingle());
    }
  };
})();
