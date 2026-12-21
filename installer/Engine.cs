// Логика установки APEX Term (без интерфейса): пакет, скачивание с докачкой, проверка, распаковка,
// ярлыки, запись в «Приложения», удаление.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using Microsoft.Win32;

namespace ApexSetup
{
    public class Progress
    {
        public string Phase = "";      // download | verify | extract | finish
        public long Done, Total;       // байты текущего этапа
        public double Speed;           // байт/с (для скачивания)
        public double Percent;         // общий процент 0..100
        public string Line;            // строка для журнала
    }

    public class Options
    {
        public string Dir;
        public bool Desktop = true, StartMenu = true, RunAfter = true, AllUsers;
    }

    public static class Engine
    {
        public const string AppName = "APEX Term";
        public const string ExeName = "APEX Term.exe";
        public const string UninstallerName = "Uninstall APEX Term.exe";
        public const string Repo = "Dubstep2004/apex-term";
        static readonly byte[] Magic = Encoding.ASCII.GetBytes("APEXPKG1");

        public static string Version => (Assembly.GetExecutingAssembly().GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "0.0.0").Split('+')[0];
        static string Meta(string k) => Assembly.GetExecutingAssembly().GetCustomAttributes<AssemblyMetadataAttribute>().FirstOrDefault(a => a.Key == k)?.Value ?? "";
        public static string PackageSha => Meta("PackageSha256").ToLowerInvariant();
        public static long PackageSize => long.TryParse(Meta("PackageSize"), out var v) ? v : 0;
        public static long UnpackedSize => long.TryParse(Meta("UnpackedSize"), out var v) ? v : 0;
        public static string PackageName => $"apex-term-{Version}-x64.zip";
        public static string PackageUrl => $"https://github.com/{Repo}/releases/download/v{Version}/{PackageName}";
        public static string ReleasesUrl => $"https://github.com/{Repo}/releases/latest";
        public static string SelfPath => Process.GetCurrentProcess().MainModule.FileName;

        public static string LogFile = Path.Combine(Path.GetTempPath(), "APEX-Term-Setup.log");
        public static void Log(string s) { try { File.AppendAllText(LogFile, $"[{DateTime.Now:HH:mm:ss}] {s}\r\n"); } catch { } }

        // ---------- встроенный пакет (полный установщик) ----------
        static long payloadOffset = -2, payloadLength;
        public static bool HasPayload
        {
            get
            {
                if (payloadOffset == -2)
                {
                    payloadOffset = -1;
                    try
                    {
                        using (var fs = new FileStream(SelfPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                        {
                            if (fs.Length > 16)
                            {
                                fs.Seek(-16, SeekOrigin.End);
                                var b = new byte[16]; fs.Read(b, 0, 16);
                                if (b.Skip(8).SequenceEqual(Magic))
                                {
                                    payloadLength = BitConverter.ToInt64(b, 0);
                                    payloadOffset = fs.Length - 16 - payloadLength;
                                    if (payloadOffset <= 0) payloadOffset = -1;
                                }
                            }
                        }
                    }
                    catch (Exception e) { Log("payload: " + e.Message); }
                }
                return payloadOffset > 0;
            }
        }
        public static long StubLength { get { var _ = HasPayload; return payloadOffset > 0 ? payloadOffset : new FileInfo(SelfPath).Length; } }

        // ---------- уже установленная версия ----------
        public class Installed { public string Dir, Version, KeyName; public bool AllUsers; }
        public static Installed FindInstalled()
        {
            foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
            {
                try
                {
                    using (var root = hive.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))
                    {
                        if (root == null) continue;
                        foreach (var name in root.GetSubKeyNames())
                        {
                            using (var k = root.OpenSubKey(name))
                            {
                                var dn = k?.GetValue("DisplayName") as string;
                                if (dn == null || !dn.StartsWith(AppName, StringComparison.OrdinalIgnoreCase)) continue;
                                var dir = k.GetValue("InstallLocation") as string;
                                if (string.IsNullOrEmpty(dir))
                                {
                                    var us = (k.GetValue("UninstallString") as string ?? "").Trim('"');
                                    var i = us.IndexOf(".exe", StringComparison.OrdinalIgnoreCase);
                                    if (i > 0) dir = Path.GetDirectoryName(us.Substring(0, i + 4).Trim('"'));
                                }
                                if (!string.IsNullOrEmpty(dir) && File.Exists(Path.Combine(dir, ExeName)))
                                    return new Installed { Dir = dir, Version = k.GetValue("DisplayVersion") as string ?? "", KeyName = name, AllUsers = hive == Registry.LocalMachine };
                            }
                        }
                    }
                }
                catch { }
            }
            return null;
        }
        public static string DefaultDir(bool allUsers) => allUsers
            ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), AppName)
            : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", AppName);

        public static bool IsAdmin()
        {
            try { return new System.Security.Principal.WindowsPrincipal(System.Security.Principal.WindowsIdentity.GetCurrent()).IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator); } catch { return false; }
        }

        // ---------- скачивание с докачкой ----------
        public static string Download(string url, Action<Progress> report, CancellationToken ct)
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12 | (SecurityProtocolType)12288;
            var dst = Path.Combine(Path.GetTempPath(), "APEX-Term-" + Version + ".zip");
            var part = dst + ".part";
            if (File.Exists(dst) && Verify(dst, null, ct)) { report(new Progress { Phase = "download", Done = 1, Total = 1, Percent = 70, Line = "Пакет уже скачан ранее — проверен" }); return dst; }
            int attempt = 0;
            while (true)
            {
                ct.ThrowIfCancellationRequested();
                long have = File.Exists(part) ? new FileInfo(part).Length : 0;
                try
                {
                    var req = (HttpWebRequest)WebRequest.Create(url);
                    req.UserAgent = "APEX-Term-Setup/" + Version;
                    req.AllowAutoRedirect = true; req.Timeout = 30000; req.ReadWriteTimeout = 30000;
                    if (have > 0) req.AddRange(have);
                    using (var resp = (HttpWebResponse)req.GetResponse())
                    {
                        if (have > 0 && resp.StatusCode != HttpStatusCode.PartialContent) have = 0;
                        long total = have + (resp.ContentLength > 0 ? resp.ContentLength : 0);
                        if (total <= 0) total = PackageSize;
                        report(new Progress { Phase = "download", Done = have, Total = total, Line = have > 0 ? $"Продолжаю загрузку с {Mb(have)}" : "Подключение к GitHub — есть" });
                        using (var rs = resp.GetResponseStream())
                        using (var fs = new FileStream(part, have > 0 ? FileMode.Append : FileMode.Create, FileAccess.Write))
                        {
                            var buf = new byte[81920]; int n; long done = have;
                            var sw = Stopwatch.StartNew(); long lastBytes = done; double lastT = 0, speed = 0; var lastReport = 0L;
                            while ((n = rs.Read(buf, 0, buf.Length)) > 0)
                            {
                                ct.ThrowIfCancellationRequested();
                                fs.Write(buf, 0, n); done += n;
                                var t = sw.Elapsed.TotalSeconds;
                                if (t - lastT >= 0.5) { var inst = (done - lastBytes) / (t - lastT); speed = speed <= 0 ? inst : speed * 0.7 + inst * 0.3; lastBytes = done; lastT = t; }
                                if (sw.ElapsedMilliseconds - lastReport > 120) { lastReport = sw.ElapsedMilliseconds; report(new Progress { Phase = "download", Done = done, Total = total, Speed = speed, Percent = total > 0 ? done * 70.0 / total : 0 }); }
                            }
                            report(new Progress { Phase = "download", Done = done, Total = total, Speed = speed, Percent = 70 });
                        }
                    }
                    break;
                }
                catch (OperationCanceledException) { throw; }
                catch (WebException e) when (e.Response is HttpWebResponse r && (int)r.StatusCode == 416) { File.Delete(part); }
                catch (Exception e)
                {
                    attempt++; Log("download: " + e.Message);
                    if (e is WebException we && we.Response is HttpWebResponse hr && hr.StatusCode == HttpStatusCode.NotFound)
                        throw new Exception("На GitHub нет файла этой версии (404). Скачайте полный установщик со страницы релизов.");
                    if (attempt >= 4) throw new Exception("Не удалось скачать: " + Friendly(e));
                    report(new Progress { Phase = "download", Line = $"Связь прервалась, повтор {attempt} из 3…" });
                    Thread.Sleep(1500 * attempt);
                }
            }
            if (File.Exists(dst)) File.Delete(dst);
            File.Move(part, dst);
            return dst;
        }
        public static string Mb(long b) => (b / 1048576.0).ToString("0.0") + " МБ";
        public static string Friendly(Exception e)
        {
            var m = e.Message;
            if (e is WebException w)
            {
                if (w.Status == WebExceptionStatus.NameResolutionFailure) return "нет интернета или DNS не отвечает";
                if (w.Status == WebExceptionStatus.Timeout) return "сервер не отвечает (таймаут)";
                if (w.Status == WebExceptionStatus.ConnectFailure) return "не удаётся подключиться к GitHub";
                if (w.Status == WebExceptionStatus.TrustFailure || w.Status == WebExceptionStatus.SecureChannelFailure) return "ошибка защищённого соединения (проверьте дату и время на ПК)";
            }
            return m;
        }

        public static bool Verify(string file, Action<Progress> report, CancellationToken ct)
        {
            if (string.IsNullOrEmpty(PackageSha)) return true;
            using (var sha = SHA256.Create())
            using (var fs = File.OpenRead(file))
            {
                var buf = new byte[1 << 20]; int n; long done = 0;
                while ((n = fs.Read(buf, 0, buf.Length)) > 0) { ct.ThrowIfCancellationRequested(); sha.TransformBlock(buf, 0, n, null, 0); done += n; report?.Invoke(new Progress { Phase = "verify", Done = done, Total = fs.Length, Percent = 70 + done * 3.0 / fs.Length }); }
                sha.TransformFinalBlock(buf, 0, 0);
                var hex = BitConverter.ToString(sha.Hash).Replace("-", "").ToLowerInvariant();
                return hex == PackageSha;
            }
        }

        // ---------- установка ----------
        public static Stream OpenPackage(string downloaded)
        {
            if (downloaded != null) return File.OpenRead(downloaded);
            var fs = new FileStream(SelfPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            return new SubStream(fs, payloadOffset, payloadLength);
        }
        public static long UnpackedTotal(Stream pkg) { using (var z = new ZipArchive(pkg, ZipArchiveMode.Read, true)) return z.Entries.Sum(e => e.Length); }

        public static void CloseRunning(string dir, Action<string> line)
        {
            var exe = Path.Combine(dir, ExeName);
            foreach (var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(ExeName)))
            {
                try
                {
                    var path = p.MainModule?.FileName;
                    if (path != null && !string.Equals(Path.GetFullPath(path), Path.GetFullPath(exe), StringComparison.OrdinalIgnoreCase)) continue;
                    line?.Invoke("Закрываю запущенный APEX Term…");
                    p.CloseMainWindow();
                    if (!p.WaitForExit(4000)) { p.Kill(); p.WaitForExit(4000); }
                }
                catch { }
            }
        }

        // папка, куда ставить: если выбрана чужая непустая папка — ставим в подпапку «APEX Term»
        public static string ResolveDir(string dir)
        {
            dir = Path.GetFullPath(dir.Trim().TrimEnd('\\'));
            if (Directory.Exists(dir) && !File.Exists(Path.Combine(dir, ExeName)) && Directory.EnumerateFileSystemEntries(dir).Any()
                && !dir.EndsWith(AppName, StringComparison.OrdinalIgnoreCase))
                dir = Path.Combine(dir, AppName);
            return dir;
        }

        public static void Install(Options o, string downloaded, Action<Progress> report, CancellationToken ct)
        {
            var dir = ResolveDir(o.Dir);
            Log("install → " + dir + (downloaded != null ? " (web)" : " (full)"));
            CloseRunning(dir, l => report(new Progress { Phase = "extract", Line = l }));
            Directory.CreateDirectory(dir);
            // старые файлы программы удаляем только в папке, где точно была программа
            if (File.Exists(Path.Combine(dir, ExeName)))
            {
                report(new Progress { Phase = "extract", Line = "Удаляю файлы старой версии (сессии и пароли остаются)" });
                foreach (var f in Directory.GetFiles(dir)) { try { File.Delete(f); } catch { } }
                foreach (var d in Directory.GetDirectories(dir)) { try { Directory.Delete(d, true); } catch { } }
            }
            using (var pkg = OpenPackage(downloaded))
            using (var zip = new ZipArchive(pkg, ZipArchiveMode.Read))
            {
                long total = zip.Entries.Sum(e => e.Length), done = 0; var last = Stopwatch.StartNew();
                double baseP = downloaded != null ? 73 : 0, span = downloaded != null ? 24 : 97;
                report(new Progress { Phase = "extract", Done = 0, Total = total, Percent = baseP, Line = $"Распаковка: {zip.Entries.Count} файлов, {Mb(total)}" });
                var root = Path.GetFullPath(dir) + Path.DirectorySeparatorChar;
                foreach (var e in zip.Entries)
                {
                    ct.ThrowIfCancellationRequested();
                    var target = Path.GetFullPath(Path.Combine(dir, e.FullName.Replace('/', '\\')));
                    if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase)) continue; // защита от путей «../»
                    if (e.FullName.EndsWith("/")) { Directory.CreateDirectory(target); continue; }
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    using (var src = e.Open()) using (var dst = File.Create(target))
                    {
                        var buf = new byte[81920]; int n;
                        while ((n = src.Read(buf, 0, buf.Length)) > 0) { dst.Write(buf, 0, n); done += n; if (last.ElapsedMilliseconds > 100) { last.Restart(); report(new Progress { Phase = "extract", Done = done, Total = total, Percent = baseP + done * span / Math.Max(1, total) }); } }
                    }
                }
                report(new Progress { Phase = "extract", Done = total, Total = total, Percent = baseP + span });
            }
            report(new Progress { Phase = "finish", Percent = 98, Line = "Ярлыки и запись в «Приложения»" });
            WriteUninstaller(dir);
            Shortcuts(dir, o);
            Register(dir, o.AllUsers);
            report(new Progress { Phase = "finish", Percent = 100, Line = "Готово" });
            Log("install ok");
        }

        static void WriteUninstaller(string dir)
        {
            var len = StubLength;
            using (var src = new FileStream(SelfPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            using (var dst = File.Create(Path.Combine(dir, UninstallerName)))
            {
                var buf = new byte[81920]; long left = len; int n;
                while (left > 0 && (n = src.Read(buf, 0, (int)Math.Min(buf.Length, left))) > 0) { dst.Write(buf, 0, n); left -= n; }
            }
        }

        static void MakeLink(string lnk, string target, string dir)
        {
            var t = Type.GetTypeFromProgID("WScript.Shell");
            object sh = Activator.CreateInstance(t);
            try
            {
                object sc = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { lnk });
                var st = sc.GetType();
                st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { target });
                st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { dir });
                st.InvokeMember("IconLocation", BindingFlags.SetProperty, null, sc, new object[] { target + ",0" });
                st.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { "APEX Term — SSH-клиент" });
                st.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
                System.Runtime.InteropServices.Marshal.FinalReleaseComObject(sc);
            }
            finally { System.Runtime.InteropServices.Marshal.FinalReleaseComObject(sh); }
        }
        static string DesktopLnk(bool all) => Path.Combine(Environment.GetFolderPath(all ? Environment.SpecialFolder.CommonDesktopDirectory : Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk");
        static string StartLnk(bool all) => Path.Combine(Environment.GetFolderPath(all ? Environment.SpecialFolder.CommonPrograms : Environment.SpecialFolder.Programs), AppName + ".lnk");
        static void Shortcuts(string dir, Options o)
        {
            var exe = Path.Combine(dir, ExeName);
            try { if (o.Desktop) MakeLink(DesktopLnk(o.AllUsers), exe, dir); else if (File.Exists(DesktopLnk(o.AllUsers))) File.Delete(DesktopLnk(o.AllUsers)); } catch (Exception e) { Log("desktop lnk: " + e.Message); }
            try { if (o.StartMenu) MakeLink(StartLnk(o.AllUsers), exe, dir); } catch (Exception e) { Log("start lnk: " + e.Message); }
        }

        static void Register(string dir, bool allUsers)
        {
            var prev = FindInstalled();
            var hive = allUsers ? Registry.LocalMachine : Registry.CurrentUser;
            var keyName = prev != null && prev.AllUsers == allUsers ? prev.KeyName : AppName;
            using (var k = hive.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\" + keyName))
            {
                long size = 0; try { size = new DirectoryInfo(dir).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length) / 1024; } catch { }
                var un = Path.Combine(dir, UninstallerName);
                k.SetValue("DisplayName", AppName);
                k.SetValue("DisplayVersion", Version);
                k.SetValue("Publisher", "APEX");
                k.SetValue("DisplayIcon", Path.Combine(dir, ExeName) + ",0");
                k.SetValue("InstallLocation", dir);
                k.SetValue("UninstallString", $"\"{un}\" --uninstall");
                k.SetValue("QuietUninstallString", $"\"{un}\" --uninstall /S");
                k.SetValue("URLInfoAbout", "https://github.com/" + Repo);
                k.SetValue("HelpLink", "https://github.com/" + Repo + "/issues");
                k.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
                k.SetValue("EstimatedSize", (int)Math.Min(int.MaxValue, size), RegistryValueKind.DWord);
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            }
        }

        public static void RunApp(string dir)
        {
            var exe = Path.Combine(ResolveDir(dir), ExeName);
            if (File.Exists(exe)) Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = Path.GetDirectoryName(exe), UseShellExecute = true });
        }

        // ---------- удаление ----------
        public static void Uninstall(bool removeData, Action<string> line)
        {
            var inst = FindInstalled();
            var dir = inst?.Dir ?? Path.GetDirectoryName(SelfPath);
            Log("uninstall " + dir);
            CloseRunning(dir, line);
            foreach (var all in new[] { false, true })
            {
                foreach (var l in new[] { DesktopLnk(all), StartLnk(all) }) try { if (File.Exists(l)) File.Delete(l); } catch { }
            }
            if (inst != null)
                try { (inst.AllUsers ? Registry.LocalMachine : Registry.CurrentUser).DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\" + inst.KeyName, false); } catch (Exception e) { Log("reg: " + e.Message); }
            line?.Invoke("Удаляю файлы программы…");
            var self = SelfPath;
            foreach (var f in Directory.GetFiles(dir)) { if (string.Equals(f, self, StringComparison.OrdinalIgnoreCase)) continue; try { File.Delete(f); } catch { } }
            foreach (var d in Directory.GetDirectories(dir)) { try { Directory.Delete(d, true); } catch { } }
            if (removeData)
            {
                line?.Invoke("Удаляю сессии и настройки…");
                try { var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), AppName); if (Directory.Exists(data)) Directory.Delete(data, true); } catch { }
            }
            // программа удаления удалит сама себя и папку после выхода
            try
            {
                Process.Start(new ProcessStartInfo("cmd.exe", $"/c ping 127.0.0.1 -n 3 >nul & del /f /q \"{self}\" & rmdir \"{dir}\"") { WindowStyle = ProcessWindowStyle.Hidden, CreateNoWindow = true, UseShellExecute = false });
            }
            catch { }
        }
    }

    // окно чтения внутри файла (пакет в конце exe)
    public class SubStream : Stream
    {
        readonly Stream s; readonly long off, len; long pos;
        public SubStream(Stream s, long off, long len) { this.s = s; this.off = off; this.len = len; s.Position = off; }
        public override bool CanRead => true; public override bool CanSeek => true; public override bool CanWrite => false;
        public override long Length => len;
        public override long Position { get => pos; set { pos = value; s.Position = off + value; } }
        public override int Read(byte[] buffer, int offset, int count)
        {
            if (pos >= len) return 0;
            if (count > len - pos) count = (int)(len - pos);
            s.Position = off + pos; int n = s.Read(buffer, offset, count); pos += n; return n;
        }
        public override long Seek(long o, SeekOrigin origin) { Position = origin == SeekOrigin.Begin ? o : origin == SeekOrigin.Current ? pos + o : len + o; return pos; }
        public override void Flush() { }
        public override void SetLength(long v) => throw new NotSupportedException();
        public override void Write(byte[] b, int o, int c) => throw new NotSupportedException();
        protected override void Dispose(bool d) { if (d) s.Dispose(); base.Dispose(d); }
    }
}
