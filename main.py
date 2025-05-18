import flet as ft


class SampleRod(ft.BarChartRod):
    def __init__(self, y: float, hovered: bool = False):
        super().__init__()
        self.hovered = hovered
        self.y = y
        self.width = 22
        self.color = ft.Colors.GREEN
        self.bg_to_y = 24
        self.bg_color = ft.Colors.WHITE

    def before_update(self):
        self.to_y = self.y
        super().before_update()


def home_page(w, h):
    Study_title = ft.Container(content=ft.Text(
        value="زمان مطالعه", size=30, weight=ft.FontWeight.BOLD
    ))
    Study_title.alignment = ft.alignment.center

    Study_time = ft.Container(content=ft.Text(
        value="00:00:00", size=25, weight=ft.FontWeight.BOLD
    ))
    Study_time.alignment = ft.alignment.center

    Button_time = ft.Container(content=ft.FilledButton(
        text="شروع مطالعه",
        bgcolor=ft.Colors.BLUE_900,
        color=ft.Colors.WHITE,
        width=130, height=50,
        style=ft.ButtonStyle(shape=ft.RoundedRectangleBorder(15))
    ))
    Button_time.alignment = ft.alignment.center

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
                bar_rods=[SampleRod(24)],
            ),
        ],
        bottom_axis=ft.ChartAxis(
            labels=[
                ft.ChartAxisLabel(value=0, label=ft.Text("جمعه", size=10)),
                ft.ChartAxisLabel(value=1, label=ft.Text("پنجشنبه", size=10)),
                ft.ChartAxisLabel(value=2, label=ft.Text("چهارشنبه", size=10)),
                ft.ChartAxisLabel(value=3, label=ft.Text("سه شنبه", size=10)),
                ft.ChartAxisLabel(value=4, label=ft.Text("دوشنبه", size=10)),
                ft.ChartAxisLabel(value=5, label=ft.Text("یکشنبه", size=10)),
                ft.ChartAxisLabel(value=6, label=ft.Text("شنبه", size=10)),
            ],
        ),
        on_chart_event=on_chart_event,
        interactive=True,
    )

    main_page = ft.Column(
        controls=[
            ft.Container(height=h / 40),
            Study_title,
            ft.Container(height=h / 40),
            Study_time,
            ft.Container(height=h / 15),
            Button_time,
            ft.Container(height=h / 20),
            ft.Container(
                chart, bgcolor=ft.Colors.TRANSPARENT, padding=5, border_radius=10, width=350, height=250
            )
        ], spacing=0, horizontal_alignment=ft.CrossAxisAlignment.CENTER
    )
    return main_page


def page2(w, h):
    return ft.Text("Page 2", size=32)


def page3(w, h):
    return ft.Text("Page 3", size=32)


def main(page: ft.Page):
    page.window.width = 380
    page.window.height = 700
    page.title = "QompOly"
    page.bgcolor = ft.Colors.TRANSPARENT
    page.padding = 0
    page.decoration = ft.BoxDecoration(
        image=ft.DecorationImage(src="bk.png", fit=ft.ImageFit.COVER)
    )
    w = page.width
    h = page.height
    data = page.route if page.route != "/" else "/user"

    def route_change(e: ft.RouteChangeEvent):
        nonlocal data
        data = e.route if e.route != "/" else "/user"

    page.on_route_change = route_change

    name = data.split("/")[1]

    row = ft.Row(controls=[ft.Container(width=15),
                           ft.CircleAvatar(width=50, height=50, background_image_src="prof.png"),
                           ft.Container(width=10),
                           ft.Text(value=name, size=16)
                           ])
    row.spacing = 0
    page.add(
        ft.Container(height=h / 50),
        row)

    # Add initial content
    content = home_page(w, h)

    # Navigation
    def changep(index: int):
        nonlocal content
        if index == 0:
            content = home_page(w, h)
        elif index == 1:
            content = page2(w, h)
        elif index == 2:
            content = page3(w, h)

        page.controls.clear()
        page.add(ft.Container(height=h / 50),
        row,content, nav)
        page.update()

    nav = ft.BottomAppBar(
        bgcolor=ft.Colors.TRANSPARENT,
        height=h / 10,
        content=ft.Row(
            spacing=80,
            alignment=ft.MainAxisAlignment.CENTER,
            controls=[
            ft.IconButton(
                icon=ft.Icons.HOME,
                on_click=lambda e: changep(0)
            ),
            ft.IconButton(
                icon=ft.Icons.QUESTION_ANSWER_OUTLINED,
                on_click=lambda e: changep(1),
                tooltip="سوالات"
            ),
            ft.IconButton(
                icon=ft.Icons.ACCOUNT_BOX,
                on_click=lambda e: changep(2),
                tooltip="کاربری"
            ),
        ],
        )
    )

    page.add(content, nav)


app = ft.app(main, view=ft.FLET_APP, assets_dir="assets", port=8020)
