// Окно установщика APEX Term — как на макете: боковая панель с шагами и логотипом, карточки, градиентный прогресс.
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;

namespace ApexSetup
{
    public class SetupWindow : Window
    {
        // ---------- цвета ----------
        static Color C(string hex) => (Color)ColorConverter.ConvertFromString(hex);
        static SolidColorBrush B(string hex) { var b = new SolidColorBrush(C(hex)); b.Freeze(); return b; }
        static readonly Brush BgMain = B("#151B2B"), Card = B("#1C2438"), CardLine = B("#2A3550"), Text = B("#E9EEF6"), Dim = B("#9AA8C2"), Dim2 = B("#7F8EA9"), Input = B("#0F1424"), Green = B("#3DDC84"), Red = B("#E5484D");
        static readonly FontFamily UiFont = new FontFamily("Segoe UI Variable Display, Segoe UI"), Mono = new FontFamily("Cascadia Mono, Consolas");

        public const string StylesXaml = @"
<ResourceDictionary xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml'>
  <Style x:Key='Btn' TargetType='Button'>
    <Setter Property='Foreground' Value='#DBE3F3'/><Setter Property='FontSize' Value='14'/><Setter Property='Cursor' Value='Hand'/>
    <Setter Property='Padding' Value='22,9'/><Setter Property='Margin' Value='10,0,0,0'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='b' CornerRadius='9' Background='#1F2840' BorderBrush='#33405E' BorderThickness='1' Padding='{TemplateBinding Padding}'>
        <ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/></Border>
      <ControlTemplate.Triggers>
        <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Background' Value='#2A3552'/></Trigger>
        <Trigger Property='IsPressed' Value='True'><Setter TargetName='b' Property='Background' Value='#18203A'/></Trigger>
        <Trigger Property='IsEnabled' Value='False'><Setter TargetName='b' Property='Opacity' Value='.45'/></Trigger>
      </ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter>
  </Style>
  <Style x:Key='BtnP' TargetType='Button' BasedOn='{StaticResource Btn}'>
    <Setter Property='Foreground' Value='White'/><Setter Property='FontWeight' Value='SemiBold'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='b' CornerRadius='9' Padding='{TemplateBinding Padding}'>
        <Border.Background><LinearGradientBrush StartPoint='0,0' EndPoint='1,1'><GradientStop Color='#3B82F6'/><GradientStop Color='#6D5CF6' Offset='1'/></LinearGradientBrush></Border.Background>
        <Border.Effect><DropShadowEffect Color='#5064FF' BlurRadius='18' ShadowDepth='4' Opacity='.45'/></Border.Effect>
        <ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/></Border>
      <ControlTemplate.Triggers>
        <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Opacity' Value='.9'/></Trigger>
        <Trigger Property='IsPressed' Value='True'><Setter TargetName='b' Property='Opacity' Value='.75'/></Trigger>
        <Trigger Property='IsEnabled' Value='False'><Setter TargetName='b' Property='Opacity' Value='.4'/></Trigger>
      </ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter>
  </Style>
  <Style x:Key='Win' TargetType='Button'>
    <Setter Property='Foreground' Value='#6B7896'/><Setter Property='FontSize' Value='13'/><Setter Property='Cursor' Value='Hand'/><Setter Property='Width' Value='34'/><Setter Property='Height' Value='28'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='b' CornerRadius='6' Background='Transparent'><ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/></Border>
      <ControlTemplate.Triggers><Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Background' Value='#2A3552'/><Setter Property='Foreground' Value='White'/></Trigger></ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value></Setter>
  </Style>
  <Style x:Key='Chk' TargetType='CheckBox'>
    <Setter Property='Foreground' Value='#D5DEF0'/><Setter Property='FontSize' Value='14'/><Setter Property='Cursor' Value='Hand'/><Setter Property='Margin' Value='0,5'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='CheckBox'>
      <StackPanel Orientation='Horizontal' Background='Transparent'>
        <Border x:Name='box' Width='20' Height='20' CornerRadius='6' Background='#0F1424' BorderBrush='#33405E' BorderThickness='1'>
          <TextBlock x:Name='mark' Text='&#x2713;' Foreground='White' FontSize='12' FontWeight='Bold' HorizontalAlignment='Center' VerticalAlignment='Center' Visibility='Collapsed'/></Border>
        <ContentPresenter Margin='10,0,0,0' VerticalAlignment='Center'/></StackPanel>
      <ControlTemplate.Triggers>
        <Trigger Property='IsChecked' Value='True'><Setter TargetName='mark' Property='Visibility' Value='Visible'/><Setter TargetName='box' Property='BorderThickness' Value='0'/>
          <Setter TargetName='box' Property='Background'><Setter.Value><LinearGradientBrush StartPoint='0,0' EndPoint='1,1'><GradientStop Color='#3B82F6'/><GradientStop Color='#6D5CF6' Offset='1'/></LinearGradientBrush></Setter.Value></Setter></Trigger>
        <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='box' Property='BorderBrush' Value='#5B7BD8'/></Trigger>
        <Trigger Property='IsEnabled' Value='False'><Setter Property='Opacity' Value='.5'/></Trigger>
      </ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter>
  </Style>
  <Style x:Key='Box' TargetType='TextBox'>
    <Setter Property='Foreground' Value='#E9EEF6'/><Setter Property='Background' Value='#0F1424'/><Setter Property='BorderBrush' Value='#33405E'/><Setter Property='CaretBrush' Value='White'/>
    <Setter Property='FontSize' Value='13'/><Setter Property='Padding' Value='10,8'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='TextBox'>
      <Border x:Name='b' CornerRadius='8' Background='{TemplateBinding Background}' BorderBrush='{TemplateBinding BorderBrush}' BorderThickness='1'>
        <ScrollViewer x:Name='PART_ContentHost' Margin='{TemplateBinding Padding}' VerticalScrollBarVisibility='{TemplateBinding VerticalScrollBarVisibility}'/></Border>
      <ControlTemplate.Triggers><Trigger Property='IsKeyboardFocused' Value='True'><Setter TargetName='b' Property='BorderBrush' Value='#3B82F6'/></Trigger></ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value></Setter>
  </Style>
</ResourceDictionary>";

        // ---------- состояние ----------
        readonly bool web = !Engine.HasPayload;
        readonly Engine.Installed installed = Engine.FindInstalled();
        readonly Options opt = new Options();
        int step;
        CancellationTokenSource cts;
        bool busy, paused;
        public string PackageUrlOverride;
        bool noAnim;

        Border root; ContentControl page; StackPanel stepsPanel;
        readonly string[] steps = { "Добро пожаловать", "Лицензия", "Папка и ярлыки", "Установка", "Готово" };

        public SetupWindow()
        {
            Title = "Установка APEX Term " + Engine.Version;
            Width = 860; Height = 580; WindowStyle = WindowStyle.None; AllowsTransparency = true; Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize; WindowStartupLocation = WindowStartupLocation.CenterScreen; FontFamily = UiFont;
            Resources.MergedDictionaries.Add((ResourceDictionary)XamlReader.Parse(StylesXaml));
            try { Icon = BitmapFrame.Create(Res("logo.png")); } catch { }
            if (web) steps[3] = "Скачивание";
            opt.Dir = installed?.Dir ?? Engine.DefaultDir(false);
            opt.AllUsers = installed?.AllUsers ?? false;
            Content = BuildRoot();
            Show(0);
            KeyDown += (s, e) => { if (e.Key == Key.Escape && !busy && step < 4) Close(); };
        }

        static Stream Res(string name) => Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        static BitmapImage Logo()
        {
            var bi = new BitmapImage(); bi.BeginInit(); bi.StreamSource = Res("logo.png"); bi.CacheOption = BitmapCacheOption.OnLoad; bi.EndInit(); bi.Freeze(); return bi;
        }

        // ---------- каркас ----------
        UIElement BuildRoot()
        {
            root = new Border { CornerRadius = new CornerRadius(14), Background = BgMain, Margin = new Thickness(20), ClipToBounds = false,
                Effect = new DropShadowEffect { BlurRadius = 30, ShadowDepth = 8, Opacity = .55, Color = Colors.Black } };
            var clip = new Border { CornerRadius = new CornerRadius(14), Background = BgMain };
            var g = new Grid();
            g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(250) });
            g.ColumnDefinitions.Add(new ColumnDefinition());
            // боковая панель
            var side = new Grid();
            side.Children.Add(new Rectangle { Fill = new LinearGradientBrush(C("#0F2A6B"), C("#1B1240"), 60) });
            side.Children.Add(new Rectangle { Fill = new RadialGradientBrush(Color.FromArgb(230, 0x2F, 0x6B, 0xFF), Colors.Transparent) { Center = new Point(0, 0), GradientOrigin = new Point(0, 0), RadiusX = 1.1, RadiusY = .75 } });
            side.Children.Add(new Rectangle { Fill = new RadialGradientBrush(Color.FromArgb(220, 0x8B, 0x5C, 0xF6), Colors.Transparent) { Center = new Point(1, 1), GradientOrigin = new Point(1, 1), RadiusX = .9, RadiusY = .65 } });
            var sp = new StackPanel { Margin = new Thickness(22, 26, 22, 0) };
            var brand = new StackPanel { Orientation = Orientation.Horizontal };
            brand.Children.Add(new Image { Source = Logo(), Width = 54, Height = 54, Effect = new DropShadowEffect { BlurRadius = 16, ShadowDepth = 6, Opacity = .5 } });
            var bt = new StackPanel { Margin = new Thickness(12, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
            bt.Children.Add(new TextBlock { Text = "APEX Term", FontSize = 21, FontWeight = FontWeights.SemiBold, Foreground = Brushes.White });
            bt.Children.Add(new TextBlock { Text = "SSH · SFTP · панели", FontSize = 12, Foreground = B("#B9C6FF") });
            brand.Children.Add(bt); sp.Children.Add(brand);
            stepsPanel = new StackPanel { Margin = new Thickness(0, 34, 0, 0) };
            sp.Children.Add(stepsPanel);
            side.Children.Add(sp);
            side.Children.Add(new TextBlock { Text = $"Версия {Engine.Version} · {(web ? "веб-установщик" : "полный установщик")}", FontSize = 11, Foreground = B("#A9B8EC"), VerticalAlignment = VerticalAlignment.Bottom, Margin = new Thickness(22, 0, 0, 18) });
            side.MouseLeftButtonDown += (s, e) => { try { DragMove(); } catch { } };
            g.Children.Add(side);
            // основная часть
            var main = new Grid { Background = BgMain };
            Grid.SetColumn(main, 1);
            main.MouseLeftButtonDown += (s, e) => { if (e.OriginalSource is Grid || e.OriginalSource is Border) try { DragMove(); } catch { } };
            page = new ContentControl { Margin = new Thickness(34, 30, 34, 24) };
            main.Children.Add(page);
            var wb = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 8, 10, 0) };
            var min = new Button { Content = "—", Style = (Style)FindResource("Win") }; min.Click += (s, e) => WindowState = WindowState.Minimized;
            var x = new Button { Content = "✕", Style = (Style)FindResource("Win") }; x.Click += (s, e) => TryClose();
            wb.Children.Add(min); wb.Children.Add(x);
            main.Children.Add(wb);
            g.Children.Add(main);
            clip.Child = g;
            // скругление углов содержимого
            clip.Loaded += (s, e) => clip.Clip = new RectangleGeometry(new Rect(0, 0, clip.ActualWidth, clip.ActualHeight), 14, 14);
            clip.SizeChanged += (s, e) => clip.Clip = new RectangleGeometry(new Rect(0, 0, clip.ActualWidth, clip.ActualHeight), 14, 14);
            root.Child = clip;
            return root;
        }

        void RenderSteps()
        {
            stepsPanel.Children.Clear();
            for (int i = 0; i < steps.Length; i++)
            {
                bool done = i < step, cur = i == step;
                var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 7, 0, 7) };
                var circle = new Border { Width = 26, Height = 26, CornerRadius = new CornerRadius(13), BorderThickness = new Thickness(done || cur ? 0 : 2), BorderBrush = new SolidColorBrush(Color.FromArgb(64, 255, 255, 255)),
                    Background = done ? Green : cur ? Brushes.White : Brushes.Transparent };
                if (cur) circle.Effect = new DropShadowEffect { Color = Colors.White, BlurRadius = 12, ShadowDepth = 0, Opacity = .45 };
                circle.Child = new TextBlock { Text = done ? "✓" : (i + 1).ToString(), FontSize = 12, FontWeight = FontWeights.Bold, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
                    Foreground = done ? B("#0B1020") : cur ? B("#2F6BFF") : B("#9FB0DE") };
                row.Children.Add(circle);
                row.Children.Add(new TextBlock { Text = steps[i], Margin = new Thickness(12, 0, 0, 0), FontSize = 14, VerticalAlignment = VerticalAlignment.Center,
                    Foreground = cur ? Brushes.White : done ? B("#DFE8FF") : B("#9FB0DE"), FontWeight = cur ? FontWeights.SemiBold : FontWeights.Normal });
                stepsPanel.Children.Add(row);
            }
        }

        // ---------- помощники разметки ----------
        static TextBlock H1(string t) => new TextBlock { Text = t, FontSize = 24, FontWeight = FontWeights.SemiBold, Foreground = Text, Margin = new Thickness(0, 0, 0, 4), TextWrapping = TextWrapping.Wrap };
        static TextBlock Sub(string t) => new TextBlock { Text = t, FontSize = 13.5, Foreground = Dim, TextWrapping = TextWrapping.Wrap, LineHeight = 20, Margin = new Thickness(0, 0, 0, 16) };
        static TextBlock Label(string t) => new TextBlock { Text = t.ToUpperInvariant(), FontSize = 11.5, Foreground = Dim2, Margin = new Thickness(0, 12, 0, 6) };
        static Border CardOf(UIElement child, double pad = 12) => new Border { Background = Card, BorderBrush = CardLine, BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(10), Padding = new Thickness(pad, pad - 2, pad, pad - 2), Child = child };
        static UIElement Feature(string title, string text)
        {
            var sp = new StackPanel();
            sp.Children.Add(new TextBlock { Text = title, FontSize = 13.5, FontWeight = FontWeights.SemiBold, Foreground = Brushes.White, Margin = new Thickness(0, 0, 0, 2) });
            sp.Children.Add(new TextBlock { Text = text, FontSize = 12.5, Foreground = B("#C9D3E6"), TextWrapping = TextWrapping.Wrap });
            var c = CardOf(sp); c.Margin = new Thickness(0, 0, 10, 10); return c;
        }
        Button Btn(string t, bool primary, RoutedEventHandler click) { var b = new Button { Content = t, Style = (Style)FindResource(primary ? "BtnP" : "Btn") }; if (click != null) b.Click += click; return b; }
        CheckBox Chk(string t, bool v) => new CheckBox { Content = t, IsChecked = v, Style = (Style)FindResource("Chk") };
        static DockPanel Footer(UIElement left, params Button[] buttons)
        {
            var d = new DockPanel { LastChildFill = false, Margin = new Thickness(0, 12, 0, 0) };
            var sp = new StackPanel { Orientation = Orientation.Horizontal }; foreach (var b in buttons) if (b != null) sp.Children.Add(b);
            DockPanel.SetDock(sp, Dock.Right); d.Children.Add(sp);
            if (left != null) { DockPanel.SetDock(left, Dock.Left); d.Children.Add(left); }
            return d;
        }
        static Grid Layout(UIElement body, UIElement footer)
        {
            var g = new Grid();
            g.RowDefinitions.Add(new RowDefinition()); g.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            g.Children.Add(body); Grid.SetRow(footer, 1); g.Children.Add(footer);
            return g;
        }

        // ---------- страницы ----------
        public void Show(int s)
        {
            step = s; RenderSteps();
            UIElement p = s == 0 ? Welcome() : s == 1 ? License() : s == 2 ? Folder() : s == 3 ? ProgressPage() : DonePage();
            page.Content = p;
            if (noAnim) { ((UIElement)page).BeginAnimation(OpacityProperty, null); page.Opacity = 1; return; }
            var fade = new System.Windows.Media.Animation.DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(220));
            ((UIElement)page).BeginAnimation(OpacityProperty, fade);
        }

        UIElement Welcome()
        {
            var sp = new StackPanel();
            sp.Children.Add(H1(installed != null ? "Обновление APEX Term" : "Установка APEX Term"));
            sp.Children.Add(Sub(installed != null
                ? $"Найдена установленная версия {installed.Version}. Она обновится до {Engine.Version} — сессии, пароли и настройки сохранятся."
                : "Удобный SSH-клиент для Windows: серверы, файлы, туннели и мониторинг в одном окне. Установка займёт около минуты."));
            var grid = new UniformGrid { Columns = 2, Margin = new Thickness(0, 4, -10, 0) };
            grid.Children.Add(Feature("🔐  Безопасно", "пароли шифруются Windows и мастер-паролем"));
            grid.Children.Add(Feature("📁  Файлы", "SFTP, FTP, S3 — перетаскиванием"));
            grid.Children.Add(Feature("📊  Мониторинг", "CPU, память, диск и сеть сервера"));
            grid.Children.Add(Feature("🎨  55 оформлений", "и редактор своего оформления"));
            sp.Children.Add(grid);
            var info = new TextBlock { FontSize = 12, Foreground = Dim2, VerticalAlignment = VerticalAlignment.Center, TextWrapping = TextWrapping.Wrap, MaxWidth = 300,
                Text = web ? $"🌐  Программа скачается с GitHub ({(Engine.PackageSize > 0 ? "~" + Math.Round(Engine.PackageSize / 1048576.0) + " МБ" : "около 90 МБ")})" : "📦  Всё нужное уже внутри — интернет не нужен" };
            return Layout(sp, Footer(info, Btn("Отмена", false, (a, b) => TryClose()), Btn("Далее  →", true, (a, b) => Show(1))));
        }

        UIElement License()
        {
            string text; using (var r = new StreamReader(Res("license.txt"), System.Text.Encoding.UTF8)) text = r.ReadToEnd();
            var sp = new DockPanel();
            var head = new StackPanel(); head.Children.Add(H1("Лицензия")); head.Children.Add(Sub("APEX Term — бесплатная программа с открытым кодом (MIT). Прочитайте и примите условия."));
            DockPanel.SetDock(head, Dock.Top); sp.Children.Add(head);
            var accept = Chk("Я принимаю условия лицензии", true); accept.Margin = new Thickness(0, 10, 0, 0);
            DockPanel.SetDock(accept, Dock.Bottom); sp.Children.Add(accept);
            var box = new TextBox { Text = text, IsReadOnly = true, TextWrapping = TextWrapping.Wrap, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, FontFamily = Mono, FontSize = 12, Style = (Style)FindResource("Box"), Foreground = B("#C9D3E6") };
            sp.Children.Add(box);
            var next = Btn("Далее  →", true, (a, b) => Show(2));
            accept.Checked += (a, b) => next.IsEnabled = true; accept.Unchecked += (a, b) => next.IsEnabled = false;
            return Layout(sp, Footer(null, Btn("←  Назад", false, (a, b) => Show(0)), next));
        }

        UIElement Folder()
        {
            var sp = new StackPanel();
            sp.Children.Add(H1("Куда установить"));
            sp.Children.Add(Sub(installed != null ? "Программа обновится в той же папке." : "Можно оставить как есть — так программа обновляется без прав администратора."));
            sp.Children.Add(Label("Папка"));
            var row = new DockPanel();
            var browse = Btn("📁  Обзор", false, null); browse.Margin = new Thickness(8, 0, 0, 0); browse.Padding = new Thickness(16, 8, 16, 8);
            DockPanel.SetDock(browse, Dock.Right); row.Children.Add(browse);
            var path = new TextBox { Text = opt.Dir, FontFamily = Mono, Style = (Style)FindResource("Box") };
            row.Children.Add(path);
            browse.Click += (a, b) =>
            {
                using (var d = new System.Windows.Forms.FolderBrowserDialog { Description = "Папка для APEX Term", SelectedPath = Directory.Exists(path.Text) ? path.Text : "" })
                    if (d.ShowDialog() == System.Windows.Forms.DialogResult.OK) path.Text = d.SelectedPath.EndsWith(Engine.AppName) ? d.SelectedPath : System.IO.Path.Combine(d.SelectedPath, Engine.AppName);
            };
            sp.Children.Add(row);
            sp.Children.Add(Label("Дополнительно"));
            var cDesk = Chk("Ярлык на рабочем столе", opt.Desktop); var cStart = Chk("Ярлык в меню «Пуск»", opt.StartMenu); var cRun = Chk("Запустить APEX Term после установки", opt.RunAfter);
            var cAll = Chk("Установить для всех пользователей ПК (нужны права администратора)", opt.AllUsers);
            cAll.IsEnabled = installed == null;
            cAll.Checked += (a, b) => { if (path.Text == Engine.DefaultDir(false)) path.Text = Engine.DefaultDir(true); };
            cAll.Unchecked += (a, b) => { if (path.Text == Engine.DefaultDir(true)) path.Text = Engine.DefaultDir(false); };
            foreach (var c in new[] { cDesk, cStart, cRun, cAll }) sp.Children.Add(c);
            var space = new DockPanel { Margin = new Thickness(0, 12, 0, 0) };
            var need = new TextBlock { FontSize = 12, Foreground = Dim2 }; var free = new TextBlock { FontSize = 12, Foreground = Dim2 };
            DockPanel.SetDock(free, Dock.Right); space.Children.Add(free); space.Children.Add(need);
            long needB = Engine.UnpackedSize > 0 ? Engine.UnpackedSize : 330L * 1048576;
            need.Text = "Нужно на диске: " + Math.Round(needB / 1048576.0) + " МБ";
            Action upd = () => { try { var drv = new DriveInfo(System.IO.Path.GetPathRoot(System.IO.Path.GetFullPath(path.Text))); free.Text = $"Свободно на {drv.Name.TrimEnd('\\')}: {drv.AvailableFreeSpace / 1073741824.0:0.#} ГБ"; free.Foreground = drv.AvailableFreeSpace < needB ? Red : Dim2; } catch { free.Text = ""; } };
            path.TextChanged += (a, b) => upd(); upd();
            sp.Children.Add(space);
            var go = Btn(installed != null ? "Обновить" : "Установить", true, (a, b) =>
            {
                if (string.IsNullOrWhiteSpace(path.Text)) return;
                opt.Dir = path.Text; opt.Desktop = cDesk.IsChecked == true; opt.StartMenu = cStart.IsChecked == true; opt.RunAfter = cRun.IsChecked == true; opt.AllUsers = cAll.IsChecked == true;
                if (opt.AllUsers && !Engine.IsAdmin()) { Elevate(); return; }
                Show(3); StartInstall();
            });
            return Layout(sp, Footer(null, Btn("←  Назад", false, (a, b) => Show(1)), go));
        }

        void Elevate()
        {
            try
            {
                var args = $"--elevated \"--dir={opt.Dir}\"" + (opt.Desktop ? "" : " --no-desktop") + (opt.StartMenu ? "" : " --no-startmenu") + (opt.RunAfter ? "" : " --no-run") + " --all-users";
                Process.Start(new ProcessStartInfo(Engine.SelfPath, args) { Verb = "runas", UseShellExecute = true });
                Close();
            }
            catch { MessageBox.Show(this, "Без прав администратора установить для всех пользователей нельзя. Снимите галочку «для всех пользователей».", "APEX Term", MessageBoxButton.OK, MessageBoxImage.Information); }
        }
        public void StartElevated(Options o) { opt.Dir = o.Dir; opt.Desktop = o.Desktop; opt.StartMenu = o.StartMenu; opt.RunAfter = o.RunAfter; opt.AllUsers = true; Show(3); StartInstall(); }

        // ---- прогресс ----
        TextBlock pctText, sizeText, spdText, leftText, elapText, title2, subText; Border barFill, barTrack; StackPanel logPanel; Button pauseBtn, cancelBtn;
        Stopwatch elapsed;
        UIElement ProgressPage()
        {
            var sp = new StackPanel();
            title2 = H1(web ? "Скачиваю APEX Term" : "Устанавливаю APEX Term"); sp.Children.Add(title2);
            subText = Sub(web ? "С GitHub · если связь оборвётся, загрузка продолжится с того же места." : "Распаковываю программу в выбранную папку."); sp.Children.Add(subText);
            var big = new StackPanel { Orientation = Orientation.Horizontal };
            pctText = new TextBlock { Text = "0%", FontSize = 36, FontWeight = FontWeights.Bold, Foreground = Text };
            sizeText = new TextBlock { Text = "подготовка…", FontSize = 16, Foreground = Dim, VerticalAlignment = VerticalAlignment.Bottom, Margin = new Thickness(14, 0, 0, 7) };
            big.Children.Add(pctText); big.Children.Add(sizeText); sp.Children.Add(big);
            barTrack = new Border { Height = 12, CornerRadius = new CornerRadius(7), Background = Input, BorderBrush = CardLine, BorderThickness = new Thickness(1), Margin = new Thickness(0, 12, 0, 12) };
            barFill = new Border { CornerRadius = new CornerRadius(7), HorizontalAlignment = HorizontalAlignment.Left, Width = 0,
                Background = new LinearGradientBrush(new GradientStopCollection { new GradientStop(C("#3B82F6"), 0), new GradientStop(C("#8B5CF6"), .55), new GradientStop(C("#EC4899"), 1) }, 0),
                Effect = new DropShadowEffect { Color = C("#8B5CF6"), BlurRadius = 16, ShadowDepth = 0, Opacity = .8 } };
            barTrack.Child = barFill; sp.Children.Add(barTrack);
            var stats = new UniformGrid { Columns = 3, Margin = new Thickness(0, 0, -10, 0) };
            UIElement Stat(string l, out TextBlock v) { var s = new StackPanel(); s.Children.Add(new TextBlock { Text = l, FontSize = 11.5, Foreground = B("#8E9BB6") }); v = new TextBlock { Text = "—", FontSize = 17, FontWeight = FontWeights.SemiBold, Foreground = Text }; s.Children.Add(v); var c = CardOf(s, 11); c.Margin = new Thickness(0, 0, 10, 0); return c; }
            stats.Children.Add(Stat(web ? "Скорость" : "Файлов", out spdText)); stats.Children.Add(Stat("Осталось", out leftText)); stats.Children.Add(Stat("Прошло", out elapText));
            sp.Children.Add(stats);
            logPanel = new StackPanel { Margin = new Thickness(0, 12, 0, 0) }; sp.Children.Add(logPanel);
            pauseBtn = Btn("⏸  Пауза", false, (a, b) => TogglePause()); pauseBtn.Visibility = web ? Visibility.Visible : Visibility.Collapsed;
            cancelBtn = Btn("Отмена", false, (a, b) => TryClose());
            return Layout(sp, Footer(null, pauseBtn, cancelBtn));
        }
        void LogLine(string s, bool ok = true)
        {
            if (logPanel == null || string.IsNullOrEmpty(s)) return;
            var row = new TextBlock { FontFamily = Mono, FontSize = 12, Foreground = Dim2, Margin = new Thickness(0, 2, 0, 2) };
            row.Inlines.Add(new System.Windows.Documents.Run(ok ? "✓ " : "⏳ ") { Foreground = ok ? Green : B("#F5C542") }); row.Inlines.Add(s);
            logPanel.Children.Add(row); while (logPanel.Children.Count > 4) logPanel.Children.RemoveAt(0);
        }
        static string Dur(double sec) { if (double.IsNaN(sec) || double.IsInfinity(sec) || sec < 0) return "—"; var t = TimeSpan.FromSeconds(Math.Round(sec)); return t.TotalHours >= 1 ? $"{(int)t.TotalHours} ч {t.Minutes} мин" : t.TotalMinutes >= 1 ? $"{t.Minutes} мин {t.Seconds} сек" : $"{t.Seconds} сек"; }
        void OnProgress(Progress p)
        {
            Dispatcher.BeginInvoke(new Action(() =>
            {
                if (p.Line != null) LogLine(p.Line, !p.Line.EndsWith("…"));
                if (p.Percent > 0) { pctText.Text = Math.Floor(p.Percent) + "%"; barFill.Width = Math.Max(10, barTrack.ActualWidth * p.Percent / 100.0); }
                elapText.Text = Dur(elapsed.Elapsed.TotalSeconds);
                if (p.Phase == "download" && p.Total > 0)
                {
                    sizeText.Text = $"{Engine.Mb(p.Done)} из {Engine.Mb(p.Total)}";
                    if (p.Speed > 0) { spdText.Text = (p.Speed / 1048576.0).ToString("0.0") + " МБ/с"; leftText.Text = Dur((p.Total - p.Done) / p.Speed); }
                }
                else if (p.Phase == "verify") { title2.Text = "Проверяю файл"; sizeText.Text = "контрольная сумма SHA-256"; pauseBtn.Visibility = Visibility.Collapsed; }
                else if (p.Phase == "extract" && p.Total > 0)
                {
                    title2.Text = installed != null ? "Обновляю APEX Term" : "Устанавливаю APEX Term"; subText.Text = "Распаковываю программу в выбранную папку.";
                    pauseBtn.Visibility = Visibility.Collapsed;
                    sizeText.Text = $"{Engine.Mb(p.Done)} из {Engine.Mb(p.Total)}";
                    var rate = p.Done / Math.Max(.5, extractWatch.Elapsed.TotalSeconds);
                    spdText.Text = web ? (rate / 1048576.0).ToString("0") + " МБ/с" : spdText.Text; leftText.Text = Dur((p.Total - p.Done) / Math.Max(1, rate));
                    if (!web) spdText.Text = (rate / 1048576.0).ToString("0") + " МБ/с";
                }
            }));
        }
        Stopwatch extractWatch = new Stopwatch();
        void TogglePause()
        {
            if (!paused) { paused = true; cts?.Cancel(); pauseBtn.Content = "▶  Продолжить"; LogLine("Пауза — нажмите «Продолжить»", false); }
            else { paused = false; pauseBtn.Content = "⏸  Пауза"; StartInstall(); }
        }
        public void StartInstall()
        {
            busy = true; cts = new CancellationTokenSource(); var ct = cts.Token;
            if (elapsed == null) elapsed = Stopwatch.StartNew();
            Task.Run(() =>
            {
                try
                {
                    string file = null;
                    if (web)
                    {
                        Dispatcher.Invoke(() => LogLine("Подключение к GitHub…", false));
                        file = Engine.Download(PackageUrlOverride ?? Engine.PackageUrl, OnProgress, ct);
                        OnProgress(new Progress { Phase = "verify", Line = "Скачано, проверяю контрольную сумму…" });
                        if (!Engine.Verify(file, OnProgress, ct)) { try { File.Delete(file); } catch { } throw new Exception("Файл повреждён при загрузке (контрольная сумма не совпала). Нажмите «Повторить» — он скачается заново."); }
                        OnProgress(new Progress { Phase = "verify", Percent = 73, Line = "Файл проверен" });
                    }
                    extractWatch.Start();
                    Engine.Install(opt, file, OnProgress, ct);
                    if (file != null) try { File.Delete(file); } catch { }
                    Dispatcher.Invoke(() => { busy = false; Show(4); });
                }
                catch (OperationCanceledException) { Dispatcher.Invoke(() => busy = false); }
                catch (Exception e) { Engine.Log("ERR " + e); Dispatcher.Invoke(() => { busy = false; ShowError(e.Message); }); }
            });
        }

        void ShowError(string msg)
        {
            var sp = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center };
            sp.Children.Add(BigCircle(false));
            var h = H1("Не получилось установить"); h.HorizontalAlignment = HorizontalAlignment.Center; h.TextAlignment = TextAlignment.Center; sp.Children.Add(h);
            var s = Sub(msg); s.TextAlignment = TextAlignment.Center; s.MaxWidth = 470; sp.Children.Add(s);
            var hint = new TextBlock { Text = "Журнал установки: " + Engine.LogFile, FontSize = 11, Foreground = Dim2, HorizontalAlignment = HorizontalAlignment.Center, TextWrapping = TextWrapping.Wrap };
            sp.Children.Add(hint);
            var footer = Footer(null, Btn("Закрыть", false, (a, b) => Close()), web ? Btn("📦  Полный установщик", false, (a, b) => Process.Start(new ProcessStartInfo(Engine.ReleasesUrl) { UseShellExecute = true })) : null, Btn("⟳  Повторить", true, (a, b) => { Show(3); StartInstall(); }));
            page.Content = Layout(sp, footer);
        }
        static Border BigCircle(bool ok)
        {
            var c = new Border { Width = 86, Height = 86, CornerRadius = new CornerRadius(43), HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 6, 0, 14),
                Background = new RadialGradientBrush(ok ? C("#5EF0A0") : C("#FF8A8A"), ok ? C("#1FAE5E") : C("#C93636")) { GradientOrigin = new Point(.3, .3), Center = new Point(.4, .4) },
                Effect = new DropShadowEffect { Color = ok ? C("#1FAE5E") : C("#C93636"), BlurRadius = 30, ShadowDepth = 6, Opacity = .5 } };
            c.Child = new TextBlock { Text = ok ? "✓" : "!", FontSize = 44, FontWeight = FontWeights.Bold, Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
            return c;
        }

        UIElement DonePage()
        {
            var sp = new StackPanel();
            sp.Children.Add(BigCircle(true));
            var h = H1(installed != null ? "APEX Term обновлён!" : "APEX Term установлен!"); h.HorizontalAlignment = HorizontalAlignment.Center; sp.Children.Add(h);
            var took = elapsed != null ? Dur(elapsed.Elapsed.TotalSeconds) : "";
            var s = Sub((web ? $"Скачано и установлено за {took}" : $"Установлено за {took}") + (opt.Desktop || opt.StartMenu ? " · ярлыки созданы" : "") + "."); s.TextAlignment = TextAlignment.Center; s.HorizontalAlignment = HorizontalAlignment.Center; sp.Children.Add(s);
            var grid = new UniformGrid { Columns = 2, Margin = new Thickness(0, 0, -10, 0) };
            grid.Children.Add(Feature("➕  Добавьте сервер", "кнопка «Сессия» → SSH"));
            grid.Children.Add(Feature("📥  Перенесите сессии", "из MobaXterm, PuTTY, WinSCP"));
            sp.Children.Add(grid);
            var run = Chk("Запустить APEX Term", opt.RunAfter); run.HorizontalAlignment = HorizontalAlignment.Center; sp.Children.Add(run);
            var done = Btn("🚀  Готово", true, (a, b) => { if (run.IsChecked == true) try { Engine.RunApp(opt.Dir); } catch { } Close(); });
            var foot = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 12, 0, 0) }; done.Margin = new Thickness(0); foot.Children.Add(done);
            return Layout(sp, foot);
        }

        void TryClose()
        {
            if (busy && MessageBox.Show(this, "Прервать установку? Уже скачанная часть сохранится — в следующий раз загрузка продолжится.", "APEX Term", MessageBoxButton.YesNo, MessageBoxImage.Question) != MessageBoxResult.Yes) return;
            cts?.Cancel(); Close();
        }

        // ---------- снимки страниц для README (--shots=папка) ----------
        public void SaveShots(string dir)
        {
            Directory.CreateDirectory(dir);
            noAnim = true;
            void Snap(string name)
            {
                UpdateLayout();
                var w = (int)Math.Ceiling(ActualWidth); var hgt = (int)Math.Ceiling(ActualHeight);
                var win = new RenderTargetBitmap(w * 2, hgt * 2, 192, 192, PixelFormats.Pbgra32);
                win.Render(this);
                var dv = new DrawingVisual();
                using (var dc = dv.RenderOpen()) { dc.DrawRectangle(B("#0B1020"), null, new Rect(0, 0, w, hgt)); dc.DrawImage(win, new Rect(0, 0, w, hgt)); }
                var rtb = new RenderTargetBitmap(w * 2, hgt * 2, 192, 192, PixelFormats.Pbgra32);
                rtb.Render(dv);
                var enc = new PngBitmapEncoder(); enc.Frames.Add(BitmapFrame.Create(rtb));
                using (var f = File.Create(System.IO.Path.Combine(dir, name + ".png"))) enc.Save(f);
            }
            Action pump = () => Dispatcher.Invoke(() => { }, System.Windows.Threading.DispatcherPriority.ApplicationIdle);
            Show(0); pump(); Snap("1-privetstvie");
            Show(1); pump(); Snap("2-licenziya");
            Show(2); pump(); Snap("3-papka");
            Show(3); elapsed = Stopwatch.StartNew(); pump();
            LogLine("Подключение к GitHub — есть"); LogLine("Найдена версия " + Engine.Version); LogLine("Скачивание " + Engine.PackageName + "…", false);
            pctText.Text = "62%"; sizeText.Text = "54,2 МБ из 87,4 МБ"; spdText.Text = "6,8 МБ/с"; leftText.Text = "5 сек"; elapText.Text = "8 сек"; pump(); barFill.Width = barTrack.ActualWidth * .62; pump();
            Snap("4-skachivanie");
            Show(4); pump(); Snap("5-gotovo");
            ShowError("Не удалось скачать: нет интернета или DNS не отвечает"); pump(); Snap("6-oshibka");
        }
    }
}
