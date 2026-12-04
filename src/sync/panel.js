import { api, passkey } from "./api.js";
import {
  createVaultKey,
  recoverVaultKey,
  recoverWithPasskey,
} from "./crypto.js";
import { account, activate, disconnect, sync, detail } from "./engine.js";
import { db } from "../storage.js";
import { esc } from "../model";
const $ = (s) => document.querySelector(s);
export async function accountPanel(show, notify, linkToken) {
  const title = "גיבוי וסנכרון";
  const display = (html) => show(title, html, "popup account-paper");
  const button = (id, label) =>
    '<button class="bordered" id="' + id + '">' + label + "</button>";
  function bind(id, action) {
    const el = $("#" + id);
    el.onclick = async () => {
      el.disabled = true;
      try {
        await action();
      } catch (e) {
        notify(e.message);
      } finally {
        el.disabled = false;
      }
    };
  }
  async function unlock(session, enroll = false) {
    const envelope = await api("keys", session);
    if (envelope) {
      const wrapped = envelope.prfKeys?.[session.credentialId];
      if (wrapped && session.prf)
        return finish(session, await recoverWithPasskey(session.prf, wrapped));
      const remembered = await db.get("cloud", "device-key:" + session.user);
      if (remembered && (!enroll || !session.prf))
        return finish(session, remembered);
      display(
        '<label>קוד שחזור<input id="recovery-input" dir="ltr" autocomplete="off"></label>' +
          button("unlock", "פתיחת הגיבוי"),
      );
      bind("unlock", async () =>
        finish(
          session,
          await recoverVaultKey(
            $("#recovery-input").value,
            envelope,
            (wrapped) =>
              api("keys", {
                ...session,
                method: "PUT",
                body: {
                  credentialId: session.credentialId,
                  prfWrapped: wrapped,
                },
              }),
            session.prf,
          ),
        ),
      );
    } else {
      const { code, key, envelope } = await createVaultKey(
        session.prf,
        session.credentialId,
      );
      display(
        '<p>שמרו את קוד השחזור במקום בטוח. אם יאבדו כל המכשירים והקוד, אי אפשר יהיה לקרוא את הגיבוי בענן. העותק המקומי ימשיך לעבוד.</p><strong dir="ltr" id="recovery-code">' +
          code +
          "</strong><p>" +
          button("copy-code", "העתקה") +
          ' <a download="recovery.txt" href="data:text/plain,' +
          code +
          '">הורדה כקובץ טקסט</a></p><label><input id="confirmed" type="checkbox"> שמרתי את קוד השחזור</label>' +
          button("confirm-code", "הפעלת גיבוי"),
      );
      bind("copy-code", () => navigator.clipboard.writeText(code));
      $("#confirm-code").disabled = true;
      $("#confirmed").onchange = (e) =>
        ($("#confirm-code").disabled = !e.target.checked);
      bind("confirm-code", async () => {
        await api("keys", { ...session, method: "PUT", body: envelope });
        await finish(session, key);
      });
    }
  }
  async function finish(session, key) {
    await db.put("cloud", key, "device-key:" + session.user);
    await activate({ user: session.user, token: session.token }, key);
    await accountPanel(show, notify);
  }
  const ac = await account();
  async function verify(body) {
    await unlock(
      await api("auth/email/verify", {
        method: "POST",
        token: ac?.token,
        body,
      }),
    );
  }
  if (linkToken !== undefined) return verify({ token: linkToken });
  const methods = await api("auth/methods").catch(() => ({ passkey: true }));
  const emailForm =
    '<label>כתובת דוא״ל<input id="email-address" dir="ltr" type="email" required autocomplete="email"></label>' +
    button("send-link", "שלחו לי קישור");
  async function send(email) {
    await api("auth/email/" + (ac ? "link" : "start"), {
      method: "POST",
      token: ac?.token,
      body: { email },
    });
    display(
      "<h3>בדקו את תיבת הדואר</h3><p>שלחנו קישור לכתובת <bdi>" +
        esc(email) +
        '</bdi>. אפשר גם להקליד כאן את הקוד שקיבלתם.</p><label>קוד כניסה<input id="email-code" dir="ltr" maxlength="6" inputmode="numeric" autocomplete="one-time-code"></label><div class="paper-actions">' +
        button("verify-code", "כניסה עם הקוד") +
        button("resend", "שליחה חוזרת") +
        "</div>",
    );
    bind("verify-code", () => verify({ email, code: $("#email-code").value }));
    bind("resend", () => send(email));
    const resend = $("#resend"),
      until = Date.now() + 60000;
    function tick() {
      if (!resend.isConnected) return;
      const left = Math.ceil((until - Date.now()) / 1000);
      resend.disabled = left > 0;
      resend.textContent =
        left > 0 ? "שליחה חוזרת בעוד " + left + " שנ׳" : "שליחה חוזרת";
      if (left > 0) setTimeout(tick, 1000);
    }
    tick();
  }
  function bindEmail() {
    if (methods.email)
      bind("send-link", () => {
        const input = $("#email-address");
        if (input.reportValidity())
          return send(input.value.trim().toLowerCase());
      });
  }
  if (!ac) {
    display(
      '<h3>ברוכים הבאים לדיו</h3><p>גיבוי מוצפן מאפשר להמשיך לכתוב מכל מכשיר.</p><div class="paper-actions">' +
        button("login", "כניסה עם מפתח גישה") +
        button("register", "יצירת חשבון עם מפתח גישה") +
        "</div>" +
        (methods.email ? "<section>" + emailForm + "</section>" : "") +
        '<div id="google-auth"></div>',
    );
    bindEmail();
    bind("register", async () => unlock(await passkey(true)));
    bind("login", async () => unlock(await passkey(false)));
    const { googleClientId } = await api("config").catch(() => ({}));
    if (methods.google && googleClientId && $("#google-auth")) {
      $("#google-auth").innerHTML = button("google", "Google");
      bind("google", async () => {
        if (!window.google)
          await new Promise((ok, fail) => {
            const s = document.createElement("script");
            s.src = "https://accounts.google.com/gsi/client";
            s.onload = ok;
            s.onerror = fail;
            document.head.append(s);
          });
        google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (data) => {
            try {
              await unlock(
                await api("auth/google", {
                  method: "POST",
                  body: { credential: data.credential },
                }),
              );
            } catch (e) {
              notify(e.message);
            }
          },
        });
        google.accounts.id.renderButton($("#google-auth"), { locale: "he" });
        $("#google").remove();
      });
    }
  } else {
    const last = await db.get("cloud", "last");
    const me = await api("me", ac).catch(() => ({}));
    display(
      "<section><h3>הגיבוי במכשיר הזה</h3><p>גיבוי אחרון · " +
        (last ? new Date(last).toLocaleString("he") : "טרם הושלם") +
        "</p><small>" +
        esc(detail) +
        '</small><div class="paper-actions">' +
        button("backup", "גבה עכשיו") +
        "</div></section>" +
        "<section><h3>דרכי כניסה</h3>" +
        (methods.google && me.google ? "<p>Google מחובר</p>" : "") +
        '<ul id="devices"></ul><div class="paper-actions">' +
        button("add-passkey", "הוספת מפתח גישה") +
        "</div>" +
        (me.email ? "<p><bdi>" + esc(me.email) + "</bdi></p>" : "") +
        (methods.email ? emailForm : "") +
        "</section>" +
        "<section><h3>קוד שחזור</h3><p>במכשיר חדש אפשר לפתוח את הגיבוי בעזרת הקוד ששמרתם בעת ההרשמה.</p></section>" +
        '<section class="paper-actions">' +
        button("logout", "יציאה מהחשבון") +
        '</section><section class="danger-zone">' +
        button("delete-cloud", "מחיקת החשבון בענן") +
        "</section>",
    );
    bindEmail();
    bind("backup", async () => {
      await sync();
      await accountPanel(show, notify);
    });
    bind("add-passkey", async () => {
      const added = await passkey(true, ac.token);
      if (added.prf) await unlock(added, true);
      else {
        await api("auth/logout", { token: added.token, method: "POST" });
        await accountPanel(show, notify);
      }
    });
    bind("logout", async () => {
      try {
        await api("auth/logout", { ...ac, method: "POST" });
      } catch (e) {
        if (e.status && e.status !== 401) throw e;
      }
      await disconnect();
      await accountPanel(show, notify);
    });
    bind("delete-cloud", async () => {
      if (prompt("למחיקת כל נתוני הענן הקלידו מחיקה") === "מחיקה") {
        await api("account", { ...ac, method: "DELETE" });
        await db.delete("cloud", "device-key:" + ac.user);
        await disconnect();
        await accountPanel(show, notify);
      }
    });
    const devices = await api("devices", ac).catch(() => []);
    if ($("#devices"))
      $("#devices").replaceChildren(
        ...devices.map((d) => {
          const item = document.createElement("li");
          item.textContent =
            "מפתח גישה · " + new Date(d.created).toLocaleDateString("he");
          return item;
        }),
      );
  }
}
