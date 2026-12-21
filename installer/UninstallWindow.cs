// Окно удаления APEX Term — в том же стиле, что и установщик.
using System;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Effects;

namespace ApexSetup
{
    public class UninstallWindow : Window
    {
        static SolidColorBrush B(string hex) => new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
        public UninstallWindow()
        {
            Title = "Удаление APEX Term"; Width = 520; Height = 330; WindowStyle = WindowStyle.None; AllowsTransparency = true; Background = Brushes.Transparent;
            ResizeMode = ResizeMode.NoResize; WindowStartupLocation = WindowStartupLocation.CenterScreen; FontFamily = new FontFamily("Segoe UI Variable Display, Segoe UI");
            Resources.MergedDictionaries.Add((ResourceDictionary)XamlReader.Parse(SetupWindow.StylesXaml));
            var root = new Border { CornerRadius = new CornerRadius(14), Background = B("#151B2B"), Margin = new Thickness(20), Padding = new Thickness(28, 24, 28, 22), Effect = new DropShadowEffect { BlurRadius = 30, ShadowDepth = 8, Opacity = .55 } };
            root.MouseLeftButtonDown += (s, e) => { try { DragMove(); } catch { } };
            var g = new Grid(); g.RowDefinitions.Add(new RowDefinition()); g.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            var sp = new StackPanel();
            sp.Children.Add(new TextBlock { Text = "Удалить APEX Term?", FontSize = 22, FontWeight = FontWeights.SemiBold, Foreground = B("#E9EEF6") });
            var info = new TextBlock { Text = "Программа и ярлыки будут удалены. Сессии, пароли и настройки по умолчанию остаются — пригодятся, если установите снова.", FontSize = 13.5, Foreground = B("#9AA8C2"), TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 6, 0, 14) };
            sp.Children.Add(info);
            var data = new CheckBox { Content = "Удалить также сессии, пароли и настройки", Style = (Style)FindResource("Chk") };
            sp.Children.Add(data);
            var status = new TextBlock { FontSize = 12, Foreground = B("#7F8EA9"), Margin = new Thickness(0, 12, 0, 0) }; sp.Children.Add(status);
            g.Children.Add(sp);
            var foot = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
            var cancel = new Button { Content = "Отмена", Style = (Style)FindResource("Btn") }; cancel.Click += (s, e) => Close();
            var del = new Button { Content = "🗑  Удалить", Style = (Style)FindResource("BtnP") };
            del.Click += async (s, e) =>
            {
                if (data.IsChecked == true && MessageBox.Show(this, "Сессии и сохранённые пароли удалятся безвозвратно. Продолжить?", "APEX Term", MessageBoxButton.YesNo, MessageBoxImage.Warning) != MessageBoxResult.Yes) return;
                del.IsEnabled = cancel.IsEnabled = data.IsEnabled = false; var rm = data.IsChecked == true;
                await Task.Run(() => Engine.Uninstall(rm, l => Dispatcher.Invoke(() => status.Text = l)));
                info.Text = "APEX Term удалён. Спасибо, что пользовались!"; status.Text = ""; del.Visibility = Visibility.Collapsed; cancel.Content = "Закрыть"; cancel.IsEnabled = true;
            };
            foot.Children.Add(cancel); foot.Children.Add(del);
            Grid.SetRow(foot, 1); g.Children.Add(foot);
            root.Child = g; Content = root;
        }
    }
}
