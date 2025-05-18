import flet as ft
from flet import TemplateRoute


class SampleRod(ft.BarChartRod):
    def __init__(self, y: float, hovered: bool = False):
        super().__init__()
        self.hovered = hovered
        self.y = y
        self.width = 22
        self.color = ft.Colors.WHITE
        self.bg_to_y = 24
        self.bg_color = ft.Colors.GREEN_300

    def before_update(self):
        self.to_y = self.y + 0.5 if self.hovered else self.y
        self.color = ft.Colors.CYAN_600 if self.hovered else ft.Colors.WHITE
        self.border_side = (
            ft.BorderSide(width=1, color=ft.Colors.GREEN_400)
            if self.hovered
            else ft.BorderSide(width=0, color=ft.Colors.WHITE)
        )
        super().before_update()



def main(page: ft.Page):
    page.window.width = 380
    page.window.height = 700
    page.title = "QompOly"
    page.bgcolor = ft.Colors.TRANSPARENT
    page.padding = 0
    page.decoration = ft.BoxDecoration(
        image=ft.DecorationImage(src="bk.png",fit=ft.ImageFit.COVER)
    )
    w = page.width
    h = page.height
    page.navigation_bar = ft.NavigationBar(
        bgcolor=ft.Colors.TRANSPARENT,
        height=h/12,
        destinations=[
            ft.NavigationBarDestination(icon=ft.Icons.HOME, label="خانه"),
            ft.NavigationBarDestination(icon=ft.Icons.QUESTION_ANSWER_OUTLINED, label="سوالات"),
            ft.NavigationBarDestination(icon=ft.Icons.SETTINGS,label="تنظیمات"),
        ]
    )


    data = page.route
    def route_change(e: ft.RouteChangeEvent):
        global data
        data = e.route
    page.on_route_change = route_change

    name = data.split("/")[1]
    row = ft.Row(controls=[ft.Container(width=15),
                           ft.CircleAvatar(width=50,height=50,background_image_src="prof.png"),
                           ft.Container(width=10),
                           ft.Text(value=name)
                           ])
    row.spacing = 0

    Study_title = ft.Container(content=ft.Text(
        value="زمان مطالعه",size=30,weight=ft.FontWeight.BOLD
        ))
    Study_title.alignment = ft.alignment.center

    Study_time = ft.Container(content=ft.Text(
        value="00:00:00",size=25,weight=ft.FontWeight.BOLD
        ))
    Study_time.alignment = ft.alignment.center

    Button_time = ft.Container(content=ft.FilledButton(
        text="شروع مطالعه",
        bgcolor=ft.Colors.BLUE_900,
        color=ft.Colors.WHITE,
        width=120,height=40,
        style=ft.ButtonStyle(shape=ft.RoundedRectangleBorder(10))
        ))
    Button_time.alignment = ft.alignment.center

    lv = ft.ListView(spacing=10, padding=20, width=250,height=250)

    for i in range(10):
        m = ft.Text(f"test {i}")
        m.text_align = ft.TextAlign.CENTER
        lv.controls.append(m)

    tops = ft.Container(content=lv,width=250,height=250,bgcolor=ft.Colors.BLUE_ACCENT_400)
    tops.alignment = ft.alignment.center

    def on_chart_event(e: ft.BarChartEvent):
        for group_index, group in enumerate(chart.bar_groups):
            for rod_index, rod in enumerate(group.bar_rods):
                rod.hovered = e.group_index == group_index and e.rod_index == rod_index
        chart.update()

    chart = ft.BarChart(
        bar_groups=[
            ft.BarChartGroup(
                x=0,
                bar_rods=[SampleRod(5)],
            ),
            ft.BarChartGroup(
                x=1,
                bar_rods=[SampleRod(6.5)],
            ),
            ft.BarChartGroup(
                x=2,
                bar_rods=[SampleRod(15)],
            ),
            ft.BarChartGroup(
                x=3,
                bar_rods=[SampleRod(7.5)],
            ),
            ft.BarChartGroup(
                x=4,
                bar_rods=[SampleRod(9)],
            ),
            ft.BarChartGroup(
                x=5,
                bar_rods=[SampleRod(11.5)],
            ),
            ft.BarChartGroup(
                x=6,
                bar_rods=[SampleRod(6)],
            ),
        ],
        bottom_axis=ft.ChartAxis(
            labels=[
                ft.ChartAxisLabel(value=0, label=ft.Text("جمعه",size=8)),
                ft.ChartAxisLabel(value=1, label=ft.Text("پنجشنبه",size=8)),
                ft.ChartAxisLabel(value=2, label=ft.Text("چهارشنبه",size=8)),
                ft.ChartAxisLabel(value=3, label=ft.Text("سه شنبه",size=8)),
                ft.ChartAxisLabel(value=4, label=ft.Text("دوشنبه",size=8)),
                ft.ChartAxisLabel(value=5, label=ft.Text("یکشنبه",size=8)),
                ft.ChartAxisLabel(value=6, label=ft.Text("شنبه",size=8)),
            ],
        ),
        on_chart_event=on_chart_event,
        interactive=True,
    )


    main_page = ft.Column(
            controls=[
                ft.Container(height=h/50),
                row,
                ft.Container(height=h/40),
                Study_title,
                ft.Container(height=h/40),
                Study_time,
                ft.Container(height=h/25),
                Button_time,
                ft.Container(height=h/15),
                ft.Container(
                    chart, bgcolor=ft.Colors.BLACK45, padding=5, border_radius=10 , width=300,height=250
                )

            ],spacing=0,horizontal_alignment=ft.CrossAxisAlignment.CENTER
        )
    page.add(
        main_page
    )


app = ft.app(main, view=ft.WEB_BROWSER, assets_dir="assets",port=8020)
