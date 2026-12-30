import { tr } from "@/i18n";
import { openDialog } from "@/ui/DialogHost";
import { protectPdf, removeProtection } from "@/services/cryptoService";
import { toast } from "@/ui/toast";

interface Form {
  user: string; owner: string;
  allowPrint: boolean; allowModify: boolean; allowCopy: boolean;
}

const INITIAL: Form = { user: "", owner: "", allowPrint: true, allowModify: false, allowCopy: false };

export async function openSecurityDialog() {
  const res = (await openDialog<Form>({
    title: tr("Contraseña y permisos"),
    width: 600,
    initial: INITIAL,
    body: (form, setForm) => {
      const f = (form as Form) ?? INITIAL;
      const chk = (k: keyof Form, label: string, hint: string) => (
        <label className="flex items-start gap-2 text-xs text-[#ced5e2]">
          <input type="checkbox" className="mt-0.5 !w-auto" checked={Boolean(f[k])}
            onChange={(e) => setForm({ ...f, [k]: e.target.checked })} />
          <span>{label}<br /><span className="text-[11px] text-[var(--muted-2)]">{hint}</span></span>
        </label>
      );
      return (
        <>
          <p className="mt-0">
            {tr("El documento se cifra con")}{" "}<b>AES-256</b>{" "}{tr("usando qpdf. La contraseña de usuario es la que pide el lector al abrir; la de propietario permite saltarse las restricciones sin quitar el cifrado.")}
          </p>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-28">{tr("Contraseña")}</span>
            <input type="password" autoComplete="new-password" value={f.user}
              onChange={(e) => setForm({ ...f, user: e.target.value })} placeholder={tr("Para abrir el documento")} />
          </div>
          <div className="mb-3 flex items-center gap-2">
            <span className="lbl w-28">{tr("De propietario")}</span>
            <input type="password" autoComplete="new-password" value={f.owner}
              onChange={(e) => setForm({ ...f, owner: e.target.value })} placeholder={tr("Opcional: se usa la misma si lo dejas vacío")} />
          </div>
          <span className="lbl">{tr("Permisos para quien abra con la contraseña de usuario")}</span>
          <div className="mt-2 flex flex-col gap-2">
            {chk("allowPrint", tr("Permitir imprimir"), tr("Si lo desmarcas, el lector bloquea la impresión."))}
            {chk("allowModify", tr("Permitir modificar"), tr("Editar, anotar o reorganizar páginas."))}
            {chk("allowCopy", tr("Permitir copiar texto"), tr("Extraer contenido con copiar y pegar."))}
          </div>
          <div className="warnbox">
            {tr("Los permisos son una señal que los lectores respetan por convención, no una barrera criptográfica: quien tenga la contraseña puede sortearlos con herramientas especializadas. Lo que sí protege de verdad es el cifrado en sí, que impide abrir el archivo sin la contraseña.")}
          </div>
          <div className="note-inline mt-3">
            {tr("Se descargará una copia cifrada. El documento que tienes abierto aquí sigue sin cifrar para que puedas continuar editándolo.")}
          </div>
        </>
      );
    },
    buttons: [
      { label: tr("Cancelar"), value: null },
      { label: tr("Quitar protección"), value: "decrypt" },
      { label: tr("Cifrar y descargar"), kind: "primary", value: "encrypt" },
    ],
    resolveWith: (b, f) => (b === null ? null : { action: b, form: f }),
  })) as { action: string; form: Form } | null;

  if (!res) return;
  if (res.action === "decrypt") { await removeProtection(); return; }
  if (!res.form.user.trim()) { toast.warn(tr("Escribe una contraseña de apertura.")); return; }
  await protectPdf({
    userPassword: res.form.user,
    ownerPassword: res.form.owner,
    allowPrint: res.form.allowPrint,
    allowModify: res.form.allowModify,
    allowCopy: res.form.allowCopy,
  });
}
