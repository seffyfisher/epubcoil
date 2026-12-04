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
export async function accountPanel(show, notify) {
  const title = "גיבוי וסנכרון";
  const display = (html) => show(title, html, "popup");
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
  if (!ac) {
    display(
      "<p>כל כתבי היד במכשיר הזה יגובו לחשבון. הגיבוי מוצפן במכשיר. אפשר לפתוח אותו במכשיר נוסף בעזרת מפתח גישה וקוד השחזור.</p>" +
        button("register", "יצירת חשבון עם מפתח גישה") +
        button("login", "כניסה עם מפתח גישה") +
        '<div id="google-auth"></div>',
    );
    bind("register", async () => unlock(await passkey(true)));
    bind("login", async () => unlock(await passkey(false)));
    const { googleClientId } = await api("config").catch(() => ({}));
    if (googleClientId && $("#google-auth")) {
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
    display(
      "<p>גיבוי אחרון · " +
        (last ? new Date(last).toLocaleString("he") : "טרם הושלם") +
        "</p><p>" +
        esc(detail) +
        "</p>" +
        button("backup", "גבה עכשיו") +
        '<h3>מפתחות גישה</h3><div id="devices"></div>' +
        button("add-passkey", "הוספת מפתח גישה") +
        button("logout", "יציאה מהחשבון") +
        button("delete-cloud", "מחיקת החשבון בענן"),
    );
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
      $("#devices").textContent = devices
        .map(
          (d) => "מפתח גישה · " + new Date(d.created).toLocaleDateString("he"),
        )
        .join(" / ");
  }
}
