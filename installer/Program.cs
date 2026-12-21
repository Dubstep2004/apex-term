// Точка входа установщика APEX Term.
//   без аргументов        — мастер установки (полный или веб — смотря есть ли пакет внутри exe)
//   /S [--force-run] [--dir=…|/D=…] [--all-users] [--no-desktop] [--no-startmenu] — тихая установка (для автообновления)
//   --uninstall [/S] [--remove-data] — удаление
//   --shots=папка         — снимки страниц мастера (для README)
using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;

namespace ApexSetup
{
    public static class Program
    {
        [STAThread]
        public static int Main(string[] args)
        {
            string Arg(string name) { var a = args.FirstOrDefault(x => x.StartsWith(name + "=", StringComparison.OrdinalIgnoreCase)); return a?.Substring(name.Length + 1).Trim('"'); }
            bool Has(string name) => args.Any(x => string.Equals(x, name, StringComparison.OrdinalIgnoreCase));
            bool silent = Has("/S") || Has("--silent");
            var dir = Arg("--dir") ?? Arg("/D");
            var urlOverride = Arg("--package-url");
            if (urlOverride != null && !(urlOverride.StartsWith("http://127.0.0.1") || urlOverride.StartsWith("http://localhost"))) urlOverride = null; // только для проверки на своём ПК
            Engine.Log($"start v{Engine.Version} args: {string.Join(" ", args)}  payload={Engine.HasPayload}");
            try
            {
                if (Has("--uninstall"))
                {
                    if (silent) { Engine.Uninstall(Has("--remove-data"), Engine.Log); return 0; }
                    var app = new Application(); return app.Run(new UninstallWindow());
                }
                if (silent)
                {
                    var inst = Engine.FindInstalled();
                    var o = new Options { Dir = dir ?? inst?.Dir ?? Engine.DefaultDir(Has("--all-users")), Desktop = !Has("--no-desktop") && (inst == null || File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Engine.AppName + ".lnk")) || inst == null), StartMenu = !Has("--no-startmenu"), AllUsers = Has("--all-users") || (inst?.AllUsers ?? false) };
                    string file = null;
                    if (!Engine.HasPayload)
                    {
                        file = Engine.Download(urlOverride ?? Engine.PackageUrl, p => { if (p.Line != null) Engine.Log(p.Line); }, CancellationToken.None);
                        if (!Engine.Verify(file, null, CancellationToken.None)) { Engine.Log("sha mismatch"); File.Delete(file); return 3; }
                    }
                    Engine.Install(o, file, p => { if (p.Line != null) Engine.Log(p.Line); }, CancellationToken.None);
                    if (file != null) try { File.Delete(file); } catch { }
                    if (Has("--force-run")) Engine.RunApp(o.Dir);
                    return 0;
                }
                var a = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
                var w = new SetupWindow { PackageUrlOverride = urlOverride };
                var shots = Arg("--shots");
                if (shots != null)
                {
                    w.ShowActivated = false; w.Left = -3000; w.Top = 0; w.WindowStartupLocation = WindowStartupLocation.Manual;
                    w.ContentRendered += (s, e) => { try { w.SaveShots(shots); } catch (Exception ex) { Engine.Log("shots: " + ex); } w.Close(); };
                    return a.Run(w);
                }
                if (Has("--elevated"))
                {
                    var o = new Options { Dir = dir ?? Engine.DefaultDir(true), Desktop = !Has("--no-desktop"), StartMenu = !Has("--no-startmenu"), RunAfter = !Has("--no-run"), AllUsers = true };
                    w.ContentRendered += (s, e) => w.StartElevated(o);
                }
                return a.Run(w);
            }
            catch (Exception e)
            {
                Engine.Log("FATAL " + e);
                if (!silent) MessageBox.Show("Ошибка установщика: " + e.Message + "\n\nЖурнал: " + Engine.LogFile, "APEX Term", MessageBoxButton.OK, MessageBoxImage.Error);
                return 1;
            }
        }
    }
}
