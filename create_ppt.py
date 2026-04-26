from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
import math

# ── Color Palette ──
NAVY      = RGBColor(0x0B, 0x1D, 0x3A)
DARK_BLUE = RGBColor(0x12, 0x2B, 0x4F)
ACCENT    = RGBColor(0x00, 0xBF, 0xD8)  # Cyan accent
ACCENT2   = RGBColor(0xFF, 0x6B, 0x35)  # Orange accent
WHITE     = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT     = RGBColor(0xE0, 0xF7, 0xFA)
GRAY_TEXT = RGBColor(0xB0, 0xC4, 0xDE)
DARK_CARD = RGBColor(0x15, 0x30, 0x55)
GREEN     = RGBColor(0x00, 0xE6, 0x76)
SOFT_WHITE= RGBColor(0xF0, 0xF4, 0xF8)

prs = Presentation()
prs.slide_width  = Inches(13.333)
prs.slide_height = Inches(7.5)
W = prs.slide_width
H = prs.slide_height

def add_bg(slide, color=NAVY):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color

def add_shape(slide, left, top, width, height, color, shape_type=MSO_SHAPE.ROUNDED_RECTANGLE):
    shp = slide.shapes.add_shape(shape_type, left, top, width, height)
    shp.fill.solid()
    shp.fill.fore_color.rgb = color
    shp.line.fill.background()
    if shape_type == MSO_SHAPE.ROUNDED_RECTANGLE:
        shp.adjustments[0] = 0.05
    return shp

def add_text_box(slide, left, top, width, height, text, font_size=18, color=WHITE, bold=False, align=PP_ALIGN.LEFT, font_name="Calibri"):
    txBox = slide.shapes.add_textbox(left, top, width, height)
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(font_size)
    p.font.color.rgb = color
    p.font.bold = bold
    p.font.name = font_name
    p.alignment = align
    return txBox

def add_accent_line(slide, left, top, width, color=ACCENT):
    shp = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, Pt(4))
    shp.fill.solid()
    shp.fill.fore_color.rgb = color
    shp.line.fill.background()
    return shp

def add_bullet_text(slide, left, top, width, height, items, font_size=16, color=WHITE, icon_color=ACCENT):
    txBox = slide.shapes.add_textbox(left, top, width, height)
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        p.space_after = Pt(8)
        p.space_before = Pt(4)
        # Bullet marker
        run_bullet = p.add_run()
        run_bullet.text = "\u25B8 "
        run_bullet.font.size = Pt(font_size)
        run_bullet.font.color.rgb = icon_color
        run_bullet.font.name = "Calibri"
        # Text
        run_text = p.add_run()
        run_text.text = item
        run_text.font.size = Pt(font_size)
        run_text.font.color.rgb = color
        run_text.font.name = "Calibri"
    return txBox

def add_card(slide, left, top, width, height, title, body_items, title_color=ACCENT, card_color=DARK_CARD, icon=""):
    shp = add_shape(slide, left, top, width, height, card_color)
    # Title with icon
    title_text = f"{icon}  {title}" if icon else title
    add_text_box(slide, left + Inches(0.25), top + Inches(0.15), width - Inches(0.5), Inches(0.5),
                 title_text, font_size=18, color=title_color, bold=True)
    add_accent_line(slide, left + Inches(0.25), top + Inches(0.55), Inches(1.5), title_color)
    add_bullet_text(slide, left + Inches(0.25), top + Inches(0.65), width - Inches(0.5), height - Inches(0.9),
                    body_items, font_size=14, color=SOFT_WHITE)

def slide_number(slide, num, total):
    add_text_box(slide, Inches(12.3), Inches(7.0), Inches(0.8), Inches(0.4),
                 f"{num}/{total}", font_size=11, color=GRAY_TEXT, align=PP_ALIGN.RIGHT)

def add_footer_bar(slide):
    shp = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, Inches(7.2), W, Inches(0.3))
    shp.fill.solid()
    shp.fill.fore_color.rgb = ACCENT
    shp.line.fill.background()
    add_text_box(slide, Inches(0.3), Inches(7.2), Inches(6), Inches(0.3),
                 "Team Eehoo  |  KLE Institute of Technology, Hubballi  |  CanSAT 2025-26",
                 font_size=10, color=NAVY, bold=True, align=PP_ALIGN.LEFT)

TOTAL_SLIDES = 8

# ══════════════════════════════════════════════
# SLIDE 1 — TITLE
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])  # blank
add_bg(slide, NAVY)

# Decorative top accent bar
shp = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, W, Inches(0.08))
shp.fill.solid(); shp.fill.fore_color.rgb = ACCENT; shp.line.fill.background()

# Decorative circles
for cx, cy, r, c in [(Inches(11), Inches(1.5), Inches(2.5), RGBColor(0x10, 0x28, 0x48)),
                       (Inches(12), Inches(5.5), Inches(1.8), RGBColor(0x0E, 0x24, 0x42)),
                       (Inches(1), Inches(6), Inches(1.5), RGBColor(0x0E, 0x24, 0x42))]:
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, cx, cy, r, r)
    s.fill.solid(); s.fill.fore_color.rgb = c; s.line.fill.background()

# Team name badge
badge = add_shape(slide, Inches(0.8), Inches(1.2), Inches(3.2), Inches(0.55), ACCENT)
add_text_box(slide, Inches(0.8), Inches(1.22), Inches(3.2), Inches(0.55),
             "TEAM EEHOO", font_size=22, color=NAVY, bold=True, align=PP_ALIGN.CENTER)

# Mission name
add_text_box(slide, Inches(0.8), Inches(2.1), Inches(9), Inches(1.2),
             "VayuMitra", font_size=72, color=WHITE, bold=True, font_name="Calibri")

add_accent_line(slide, Inches(0.8), Inches(3.4), Inches(4), ACCENT)

add_text_box(slide, Inches(0.8), Inches(3.6), Inches(10), Inches(0.8),
             "Altitude-Based Air Quality Profiling Mission", font_size=28, color=ACCENT, bold=False)

add_text_box(slide, Inches(0.8), Inches(4.3), Inches(10), Inches(0.7),
             "A CanSAT for Vertical Pollution & Inversion-Layer Detection\nover Tier-2 Karnataka Cities",
             font_size=18, color=GRAY_TEXT)

# Bottom info
add_text_box(slide, Inches(0.8), Inches(5.6), Inches(5), Inches(0.4),
             "CanSAT Competition 2025-26", font_size=16, color=GRAY_TEXT)
add_text_box(slide, Inches(0.8), Inches(6.0), Inches(5), Inches(0.4),
             "IEEE AESS KLEIT  x  IEEE PES KLEIT", font_size=14, color=GRAY_TEXT)

add_footer_bar(slide)
slide_number(slide, 1, TOTAL_SLIDES)


# ══════════════════════════════════════════════
# SLIDE 2 — PROBLEM STATEMENT
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(slide, NAVY)

add_text_box(slide, Inches(0.8), Inches(0.4), Inches(8), Inches(0.7),
             "Problem Statement", font_size=40, color=WHITE, bold=True)
add_accent_line(slide, Inches(0.8), Inches(1.1), Inches(3))

# THE Problem — highlight card
problem_card = add_shape(slide, Inches(0.8), Inches(1.5), Inches(11.7), Inches(1.5), RGBColor(0x1A, 0x0A, 0x0A))
# Red left border
red_bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.8), Inches(1.5), Pt(6), Inches(1.5))
red_bar.fill.solid(); red_bar.fill.fore_color.rgb = RGBColor(0xFF, 0x44, 0x44); red_bar.line.fill.background()

txBox = slide.shapes.add_textbox(Inches(1.15), Inches(1.55), Inches(11.2), Inches(1.4))
tf = txBox.text_frame; tf.word_wrap = True
p = tf.paragraphs[0]
run = p.add_run()
run.text = "THE PROBLEM:  "
run.font.size = Pt(14); run.font.color.rgb = RGBColor(0xFF, 0x44, 0x44); run.font.bold = True; run.font.name = "Calibri"
run2 = p.add_run()
run2.text = "Every AQI monitoring station in tier-2 Karnataka cities measures pollution at only ONE altitude \u2014 ground level. But pollution is NOT vertically uniform. The vertical gradient of gases and the altitude of the thermal inversion layer are completely unknown."
run2.font.size = Pt(16); run2.font.color.rgb = SOFT_WHITE; run2.font.name = "Calibri"

# What is an Inversion Layer? card
add_card(slide, Inches(0.8), Inches(3.3), Inches(5.5), Inches(2.0),
         "What is a Thermal Inversion?", [
             "Normally: air gets cooler as you go up",
             "Inversion: a warm layer TRAPS cold air below",
             "Pollutants get stuck near the ground",
             "This causes hazardous air for hours"
         ], title_color=ACCENT2, icon="\U0001F321")

# Why it matters card
add_card(slide, Inches(6.8), Inches(3.3), Inches(5.5), Inches(2.0),
         "Why Does This Matter?",  [
             "Public health: people breathe trapped pollution",
             "Drone safety: no vertical air quality data",
             "Urban planning: blind to real exposure levels",
             "No data = no solutions for tier-2 cities"
         ], title_color=GREEN, icon="\u26A0\uFE0F")

# The gap
add_shape(slide, Inches(0.8), Inches(5.6), Inches(11.7), Inches(1.2), DARK_CARD)
add_text_box(slide, Inches(1.1), Inches(5.7), Inches(11.2), Inches(1.0),
             "\U0001F50D  DATA GAP:  Ground stations CANNOT detect vertical pollutant layering or the inversion layer that traps it \u2014 this leaves a critical blind spot in public health, urban planning, and drone operations.",
             font_size=15, color=ACCENT, bold=False)

add_footer_bar(slide)
slide_number(slide, 2, TOTAL_SLIDES)


# ══════════════════════════════════════════════
# SLIDE 3 — PROBLEM SOLUTION
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(slide, NAVY)

add_text_box(slide, Inches(0.8), Inches(0.4), Inches(8), Inches(0.7),
             "Our Solution: VayuMitra", font_size=40, color=WHITE, bold=True)
add_accent_line(slide, Inches(0.8), Inches(1.1), Inches(3))

# Solution summary
add_text_box(slide, Inches(0.8), Inches(1.4), Inches(11.5), Inches(0.8),
             "A CanSAT that flies up on a helium balloon, sampling air quality at EVERY altitude \u2014 then transmits live data to a laptop dashboard that builds a vertical pollution map in real time.",
             font_size=18, color=SOFT_WHITE)

# How it works - step cards
steps = [
    ("\U0001F388", "LAUNCH", "CanSAT ascends on\na helium balloon,\nsampling air at\nevery altitude"),
    ("\U0001F4E1", "TRANSMIT", "ESP32 sends live\nsensor data via\nWi-Fi at 1 Hz to\nground laptop"),
    ("\U0001F4CA", "VISUALIZE", "React dashboard\nbuilds a vertical\npollution profile\nin real time"),
    ("\U0001F6A8", "DETECT", "Automatic alert\nwhen a thermal\ninversion layer\nis found"),
]

for i, (icon, title, desc) in enumerate(steps):
    left = Inches(0.8 + i * 3.1)
    # Card
    add_shape(slide, left, Inches(2.6), Inches(2.7), Inches(2.8), DARK_CARD)
    # Step number circle
    circ = slide.shapes.add_shape(MSO_SHAPE.OVAL, left + Inches(1.0), Inches(2.75), Inches(0.65), Inches(0.65))
    circ.fill.solid(); circ.fill.fore_color.rgb = ACCENT; circ.line.fill.background()
    add_text_box(slide, left + Inches(1.0), Inches(2.78), Inches(0.65), Inches(0.6),
                 str(i+1), font_size=24, color=NAVY, bold=True, align=PP_ALIGN.CENTER)
    # Icon
    add_text_box(slide, left, Inches(3.5), Inches(2.7), Inches(0.5),
                 icon, font_size=32, color=WHITE, align=PP_ALIGN.CENTER)
    # Title
    add_text_box(slide, left, Inches(4.0), Inches(2.7), Inches(0.4),
                 title, font_size=16, color=ACCENT, bold=True, align=PP_ALIGN.CENTER)
    # Desc
    add_text_box(slide, left + Inches(0.15), Inches(4.4), Inches(2.4), Inches(1.0),
                 desc, font_size=13, color=GRAY_TEXT, align=PP_ALIGN.CENTER)

# Mission Objectives
add_shape(slide, Inches(0.8), Inches(5.7), Inches(11.7), Inches(1.3), DARK_CARD)
add_text_box(slide, Inches(1.1), Inches(5.75), Inches(3), Inches(0.4),
             "MISSION OBJECTIVES", font_size=14, color=ACCENT, bold=True)
objectives = [
    "Continuously measure Pressure, Temperature, Humidity & Orientation from ground to peak altitude",
    "Build a live altitude-vs-AQI vertical profile on the ground dashboard",
    "Automatically detect and flag thermal inversion layers where temperature increases with altitude",
]
add_bullet_text(slide, Inches(1.1), Inches(6.05), Inches(11.2), Inches(1.0), objectives, font_size=13, color=SOFT_WHITE)

add_footer_bar(slide)
slide_number(slide, 3, TOTAL_SLIDES)


# ══════════════════════════════════════════════
# SLIDE 4 — TEAM MEMBERS
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(slide, NAVY)

add_text_box(slide, Inches(0.8), Inches(0.4), Inches(8), Inches(0.7),
             "Meet Team Eehoo", font_size=40, color=WHITE, bold=True)
add_accent_line(slide, Inches(0.8), Inches(1.1), Inches(3))

add_text_box(slide, Inches(0.8), Inches(1.3), Inches(10), Inches(0.5),
             "Electronics & Communication Engineering, 2nd Year  |  KLE Institute of Technology, Hubballi (VTU)",
             font_size=16, color=GRAY_TEXT)

# Team member cards
members = [
    ("\U0001F451", "Nijagowda Patil", "2KE24EC082", "Team Lead", "Firmware & Integration",
     "Leads the team. Writes the ESP32\ncode and integrates all hardware.", ACCENT),
    ("\u26A1", "Md Aiyan Inamdar", "2KE24EC077", "Hardware Lead", "Circuit Design / PCB / Sensors",
     "Designs the circuit, builds the PCB,\nand calibrates all sensors.", ACCENT2),
    ("\U0001F4BB", "Md Saifali Abbunavar", "2KE24EC078", "Software Lead", "Ground Station / Dashboard",
     "Builds the React dashboard and\nreal-time data visualization.", GREEN),
]

for i, (icon, name, usn, role, detail, desc, clr) in enumerate(members):
    left = Inches(0.8 + i * 4.0)
    # Card background
    add_shape(slide, left, Inches(2.0), Inches(3.6), Inches(4.0), DARK_CARD)
    # Icon circle
    circ = slide.shapes.add_shape(MSO_SHAPE.OVAL, left + Inches(1.3), Inches(2.2), Inches(1.0), Inches(1.0))
    circ.fill.solid(); circ.fill.fore_color.rgb = clr; circ.line.fill.background()
    add_text_box(slide, left + Inches(1.3), Inches(2.3), Inches(1.0), Inches(0.9),
                 icon, font_size=36, color=NAVY, align=PP_ALIGN.CENTER)
    # Name
    add_text_box(slide, left, Inches(3.35), Inches(3.6), Inches(0.45),
                 name, font_size=22, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
    # USN
    add_text_box(slide, left, Inches(3.75), Inches(3.6), Inches(0.3),
                 usn, font_size=12, color=GRAY_TEXT, align=PP_ALIGN.CENTER)
    # Role badge
    badge = add_shape(slide, left + Inches(0.7), Inches(4.15), Inches(2.2), Inches(0.35), clr)
    add_text_box(slide, left + Inches(0.7), Inches(4.15), Inches(2.2), Inches(0.35),
                 role, font_size=13, color=NAVY, bold=True, align=PP_ALIGN.CENTER)
    # Detail
    add_text_box(slide, left, Inches(4.6), Inches(3.6), Inches(0.3),
                 detail, font_size=12, color=clr, align=PP_ALIGN.CENTER)
    # Description
    add_text_box(slide, left + Inches(0.2), Inches(4.95), Inches(3.2), Inches(0.9),
                 desc, font_size=13, color=GRAY_TEXT, align=PP_ALIGN.CENTER)

# Faculty Advisor
add_shape(slide, Inches(0.8), Inches(6.2), Inches(11.7), Inches(0.7), DARK_CARD)
add_text_box(slide, Inches(1.1), Inches(6.25), Inches(11.2), Inches(0.6),
             "\U0001F393  Faculty Advisor:  Dr. Puneeth Thotad  \u2014  Dept. of ECE, KLEIT Hubballi  |  +91 94800 92730",
             font_size=16, color=SOFT_WHITE)

add_footer_bar(slide)
slide_number(slide, 4, TOTAL_SLIDES)


# ══════════════════════════════════════════════
# SLIDE 5 — SYSTEM OVERVIEW
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(slide, NAVY)

add_text_box(slide, Inches(0.8), Inches(0.4), Inches(8), Inches(0.7),
             "System Overview", font_size=40, color=WHITE, bold=True)
add_accent_line(slide, Inches(0.8), Inches(1.1), Inches(3))

add_text_box(slide, Inches(0.8), Inches(1.3), Inches(11), Inches(0.5),
             "VayuMitra is built around an ESP32 dual-core MCU with 5 integrated subsystems",
             font_size=18, color=GRAY_TEXT)

# 5 Subsystem cards
subsystems = [
    ("\U0001F9EA", "SENSING", ACCENT, [
        "BME280: Pressure,",
        "  Temperature, Humidity",
        "MPU-6050: Accelerometer",
        "  + Gyroscope (6-axis)",
        "MQ-135: Air Quality",
        "  (CO2, NH3, NOx, etc.)"
    ]),
    ("\U0001F9E0", "PROCESSING", ACCENT2, [
        "ESP32 DevKit V1",
        "Dual-core @ 240 MHz",
        "520 KB SRAM",
        "Arduino firmware",
        "1 Hz sampling loop",
        "JSON packet assembly"
    ]),
    ("\U0001F4E1", "COMMUNICATION", GREEN, [
        "ESP32 Wi-Fi AP mode",
        'SSID: "CanSAT_Eehoo"',
        "HTTP + WebSocket",
        "1 Hz telemetry rate",
        "Laptop joins AP",
        "60s buffer for drops"
    ]),
    ("\U0001F50B", "POWER", RGBColor(0xFF, 0xD7, 0x00), [
        "18650 Li-ion 3.7V",
        "2200 mAh capacity",
        "TP4056 protection",
        "AMS1117-3.3V LDO",
        "~240 mA average",
        "~9 hour runtime!"
    ]),
    ("\U0001F4BB", "GROUND STATION", RGBColor(0xCB, 0x6C, 0xE6), [
        "Node.js + Express",
        "React + Recharts",
        "Live charts & gauges",
        "CSV export",
        "Inversion detector",
        "Anomaly alerts"
    ]),
]

for i, (icon, title, clr, items) in enumerate(subsystems):
    left = Inches(0.5 + i * 2.5)
    w = Inches(2.3)
    # Card
    add_shape(slide, left, Inches(1.9), w, Inches(3.8), DARK_CARD)
    # Icon
    add_text_box(slide, left, Inches(2.0), w, Inches(0.5),
                 icon, font_size=28, color=WHITE, align=PP_ALIGN.CENTER)
    # Title
    add_text_box(slide, left, Inches(2.5), w, Inches(0.4),
                 title, font_size=14, color=clr, bold=True, align=PP_ALIGN.CENTER)
    add_accent_line(slide, left + Inches(0.3), Inches(2.85), Inches(1.7), clr)
    # Items
    y = Inches(3.0)
    for item in items:
        add_text_box(slide, left + Inches(0.15), y, w - Inches(0.3), Inches(0.25),
                     item, font_size=11, color=SOFT_WHITE, align=PP_ALIGN.LEFT)
        y += Inches(0.22)

# Data Flow
add_shape(slide, Inches(0.5), Inches(5.9), Inches(12.3), Inches(1.1), DARK_CARD)
add_text_box(slide, Inches(0.8), Inches(5.95), Inches(3), Inches(0.35),
             "DATA FLOW", font_size=14, color=ACCENT, bold=True)

flow_text = "Sensors  \u2192  ESP32 (1 Hz sampling)  \u2192  JSON packet  \u2192  Wi-Fi AP + HTTP  \u2192  Laptop WebSocket  \u2192  React Dashboard  \u2192  Live Charts + CSV + Inversion Detector"
add_text_box(slide, Inches(0.8), Inches(6.3), Inches(11.8), Inches(0.6),
             flow_text, font_size=15, color=SOFT_WHITE)

add_footer_bar(slide)
slide_number(slide, 5, TOTAL_SLIDES)


# ══════════════════════════════════════════════
# SLIDE 6 — CIRCUIT DESIGN
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(slide, NAVY)

add_text_box(slide, Inches(0.8), Inches(0.4), Inches(8), Inches(0.7),
             "Circuit Design", font_size=40, color=WHITE, bold=True)
add_accent_line(slide, Inches(0.8), Inches(1.1), Inches(3))

# Power chain visualization
add_shape(slide, Inches(0.8), Inches(1.5), Inches(11.7), Inches(1.8), DARK_CARD)
add_text_box(slide, Inches(1.1), Inches(1.55), Inches(3), Inches(0.35),
             "POWER CHAIN", font_size=14, color=ACCENT2, bold=True)

# Power chain boxes
chain = [
    ("18650 Cell\n3.7V 2200mAh", ACCENT2),
    ("TP4056\nProtection", RGBColor(0xFF, 0x99, 0x00)),
    ("AMS1117\n3.3V LDO", GREEN),
    ("3.3V Rail\nAll Sensors", ACCENT),
]
for i, (label, clr) in enumerate(chain):
    x = Inches(1.0 + i * 3.0)
    add_shape(slide, x, Inches(2.05), Inches(2.0), Inches(0.9), clr)
    add_text_box(slide, x, Inches(2.1), Inches(2.0), Inches(0.85),
                 label, font_size=13, color=NAVY, bold=True, align=PP_ALIGN.CENTER)
    if i < len(chain) - 1:
        add_text_box(slide, x + Inches(2.0), Inches(2.2), Inches(1.0), Inches(0.5),
                     "\u2192", font_size=28, color=WHITE, align=PP_ALIGN.CENTER)

# Sensor connections
add_shape(slide, Inches(0.8), Inches(3.6), Inches(5.5), Inches(3.2), DARK_CARD)
add_text_box(slide, Inches(1.1), Inches(3.65), Inches(3), Inches(0.35),
             "SENSOR CONNECTIONS", font_size=14, color=ACCENT, bold=True)
add_accent_line(slide, Inches(1.1), Inches(3.95), Inches(2))

sensor_items = [
    "BME280 & MPU-6050 share I2C bus",
    "SDA = GPIO 21  |  SCL = GPIO 22",
    "10k\u03A9 pull-up resistors to 3.3V",
    "MQ-135 analog out \u2192 GPIO 34 (ADC1)",
    "GPIO 34 is Wi-Fi safe (ADC1 channel)",
    "ADC2 is disabled during Wi-Fi \u2014 avoided!"
]
add_bullet_text(slide, Inches(1.1), Inches(4.1), Inches(5.0), Inches(2.6), sensor_items, font_size=14, color=SOFT_WHITE)

# Protection features
add_shape(slide, Inches(6.8), Inches(3.6), Inches(5.7), Inches(3.2), DARK_CARD)
add_text_box(slide, Inches(7.1), Inches(3.65), Inches(4), Inches(0.35),
             "PROTECTION & FILTERING", font_size=14, color=GREEN, bold=True)
add_accent_line(slide, Inches(7.1), Inches(3.95), Inches(2), GREEN)

protection_items = [
    "100nF ceramic cap on each sensor Vcc",
    "Placed as close to module as possible",
    "100uF bulk cap on 5V rail entry",
    "Handles Wi-Fi TX burst transients",
    "TP4056 provides battery protection",
    "Total avg current: ~240mA = ~9hr runtime"
]
add_bullet_text(slide, Inches(7.1), Inches(4.1), Inches(5.2), Inches(2.6), protection_items, font_size=14, color=SOFT_WHITE)

add_footer_bar(slide)
slide_number(slide, 6, TOTAL_SLIDES)


# ══════════════════════════════════════════════
# SLIDE 7 — ESP32 PINOUT CONFIGURATION
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(slide, NAVY)

add_text_box(slide, Inches(0.8), Inches(0.4), Inches(8), Inches(0.7),
             "ESP32 Pinout Configuration", font_size=40, color=WHITE, bold=True)
add_accent_line(slide, Inches(0.8), Inches(1.1), Inches(3))

add_text_box(slide, Inches(0.8), Inches(1.3), Inches(11), Inches(0.5),
             "Carefully chosen pins avoid strapping-pin conflicts & ensure Wi-Fi compatibility",
             font_size=16, color=GRAY_TEXT)

# Pin table as cards
pins = [
    ("GPIO 21", "I2C SDA", "BME280 + MPU-6050 data line\n10k\u03A9 pull-up to 3.3V", ACCENT),
    ("GPIO 22", "I2C SCL", "BME280 + MPU-6050 clock line\n10k\u03A9 pull-up to 3.3V", ACCENT),
    ("GPIO 34", "ADC1_CH6", "MQ-135 analog output\nInput-only, Wi-Fi safe!", GREEN),
    ("GPIO 35", "ADC1_CH7", "Battery voltage sense\n100k/100k divider", ACCENT2),
    ("GPIO 2", "LED Output", "Onboard blue LED\nPacket TX heartbeat", RGBColor(0x64, 0xB5, 0xF6)),
    ("3.3V / VIN / GND", "Power", "AMS1117 output / TP4056 out\nCommon ground plane", RGBColor(0xFF, 0xD7, 0x00)),
]

for i, (pin, func, desc, clr) in enumerate(pins):
    col = i % 3
    row = i // 3
    left = Inches(0.8 + col * 4.1)
    top = Inches(1.9 + row * 2.3)
    # Card
    add_shape(slide, left, top, Inches(3.7), Inches(2.0), DARK_CARD)
    # Pin badge
    badge = add_shape(slide, left + Inches(0.15), top + Inches(0.15), Inches(1.8), Inches(0.4), clr)
    add_text_box(slide, left + Inches(0.15), top + Inches(0.15), Inches(1.8), Inches(0.4),
                 pin, font_size=13, color=NAVY, bold=True, align=PP_ALIGN.CENTER)
    # Function
    add_text_box(slide, left + Inches(2.1), top + Inches(0.18), Inches(1.5), Inches(0.35),
                 func, font_size=13, color=clr, bold=True, align=PP_ALIGN.LEFT)
    # Description
    add_text_box(slide, left + Inches(0.2), top + Inches(0.7), Inches(3.3), Inches(1.2),
                 desc, font_size=14, color=SOFT_WHITE)

# I2C Address Map
add_shape(slide, Inches(0.8), Inches(6.5), Inches(5.5), Inches(0.5), DARK_CARD)
add_text_box(slide, Inches(1.0), Inches(6.5), Inches(5.3), Inches(0.5),
             "I2C Map:  BME280 @ 0x76 (SDO\u2192GND)  |  MPU-6050 @ 0x68 (AD0\u2192GND)",
             font_size=13, color=ACCENT, bold=False)

# Safety note
add_shape(slide, Inches(6.8), Inches(6.5), Inches(5.7), Inches(0.5), DARK_CARD)
add_text_box(slide, Inches(7.0), Inches(6.5), Inches(5.3), Inches(0.5),
             "\u26A0  Strapping pins (GPIO 0, 2, 5, 12, 15) avoided for sensor I/O",
             font_size=13, color=ACCENT2, bold=False)

add_footer_bar(slide)
slide_number(slide, 7, TOTAL_SLIDES)


# ══════════════════════════════════════════════
# SLIDE 8 — THANK YOU / SUMMARY
# ══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
add_bg(slide, NAVY)

# Decorative circles
for cx, cy, r, c in [(Inches(10), Inches(0.5), Inches(3), RGBColor(0x10, 0x28, 0x48)),
                       (Inches(0.5), Inches(5), Inches(2), RGBColor(0x0E, 0x24, 0x42))]:
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, cx, cy, r, r)
    s.fill.solid(); s.fill.fore_color.rgb = c; s.line.fill.background()

add_text_box(slide, Inches(0.8), Inches(1.0), Inches(11.5), Inches(1.0),
             "Thank You!", font_size=60, color=WHITE, bold=True, align=PP_ALIGN.CENTER)

add_accent_line(slide, Inches(5.5), Inches(2.1), Inches(2.3))

add_text_box(slide, Inches(1.5), Inches(2.5), Inches(10.3), Inches(0.6),
             "VayuMitra  \u2014  Making the Invisible Visible", font_size=28, color=ACCENT, align=PP_ALIGN.CENTER)

# Summary cards
summary = [
    ("\U0001F3AF", "Mission", "First-ever vertical AQI\nprofile for Hubballi-Dharwad", ACCENT),
    ("\U0001F6E0", "Technology", "ESP32 + BME280 + MPU6050\n+ MQ-135 + Wi-Fi telemetry", ACCENT2),
    ("\U0001F4CA", "Output", "Live altitude-vs-AQI chart\nwith inversion detection", GREEN),
]

for i, (icon, title, desc, clr) in enumerate(summary):
    left = Inches(1.0 + i * 3.8)
    add_shape(slide, left, Inches(3.4), Inches(3.4), Inches(2.0), DARK_CARD)
    add_text_box(slide, left, Inches(3.5), Inches(3.4), Inches(0.5),
                 icon, font_size=30, color=WHITE, align=PP_ALIGN.CENTER)
    add_text_box(slide, left, Inches(4.0), Inches(3.4), Inches(0.4),
                 title, font_size=18, color=clr, bold=True, align=PP_ALIGN.CENTER)
    add_text_box(slide, left + Inches(0.2), Inches(4.45), Inches(3.0), Inches(0.8),
                 desc, font_size=14, color=SOFT_WHITE, align=PP_ALIGN.CENTER)

# Contact
add_text_box(slide, Inches(2), Inches(5.8), Inches(9.3), Inches(0.4),
             "Team Eehoo  |  KLE Institute of Technology, Hubballi  |  nijagowda@gmail.com",
             font_size=16, color=GRAY_TEXT, align=PP_ALIGN.CENTER)
add_text_box(slide, Inches(2), Inches(6.2), Inches(9.3), Inches(0.4),
             "Faculty Advisor: Dr. Puneeth Thotad  |  Dept. of ECE",
             font_size=14, color=GRAY_TEXT, align=PP_ALIGN.CENTER)

add_footer_bar(slide)
slide_number(slide, 8, TOTAL_SLIDES)


# ── Save ──
output_path = "/Users/nija/Documents/Competitions/CANSAT KLEIT 2026 APRIL/VayuMitra_Presentation.pptx"
prs.save(output_path)
print(f"Saved to: {output_path}")
