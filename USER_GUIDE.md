# Velxio Multi-User - User Guide

## Getting Started

### Creating an Account
1. Navigate to the Velxio homepage
2. Click **Sign Up**
3. Enter your email, username, and password
4. Verify your email address

### First Steps
- **Dashboard**: Your personal workspace showing your classrooms and projects
- **Editor**: Write, compile, and simulate Arduino/ESP32 code
- **Examples**: Browse 300+ starter projects

---

## Classrooms

### Joining a Classroom
1. Get the **join code** from your teacher
2. Click **Join Classroom** on your dashboard
3. Enter the 8-character code

### Your Classroom View
- **My Classes**: List of classrooms you're enrolled in
- **My Exercises**: Exercises assigned to you with due dates
- **My Submissions**: Your submitted work and grades

### Working on Exercises
1. Click an exercise from **My Exercises**
2. Read the instructions
3. Write your code in the editor
4. Click **Run** to test
5. Click **Submit** when ready

### Viewing Grades
- Go to **My Submissions**
- Click an exercise to see detailed feedback
- View rubric breakdown and teacher comments

---

## Editor

### Writing Code
- **Monaco Editor**: Full-featured code editor with IntelliSense
- **Multi-file**: Create multiple files (`.ino`, `.h`, `.cpp`)
- **Auto-save**: Changes saved automatically

### Boards Supported
| Board | Architecture | Language Modes |
|-------|-------------|----------------|
| Arduino Uno/Nano/Mega | AVR | Arduino C++ |
| ESP32 / ESP32-S3 / ESP32-C3 | Xtensa/RISC-V | Arduino C++, MicroPython, ESP-IDF |
| Raspberry Pi Pico | RP2040 | Arduino C++, MicroPython |
| Raspberry Pi 3/4/5 | ARM64 | MicroPython, Linux |

### Compilation & Simulation
1. Select your board from the dropdown
2. Write your sketch
2. Click **Compile** (checks for errors)
3. Click **Run** (starts simulation)
4. Use **Serial Monitor** for debug output

### Electrical Simulation (⚡)
- Click the **⚡** button in the toolbar
- Simulates real electrical behavior with SPICE
- LEDs show real brightness based on current
- `analogRead()` returns real voltage values
- Downloads ngspice WASM (~39 MB) on first use

---

## Projects

### Saving Projects
- Click **Save** in the file explorer
- Projects saved as `.vlx` files (portable, single-file)
- Auto-save available for logged-in users

### Exporting/Importing
- **Export**: Download `.vlx` file
- **Import**: Upload `.vlx` or Wokwi `.zip` files
- **Share**: Generate shareable links (requires account)

---

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Compile | `Ctrl+S` / `Cmd+S` |
| Run | `Ctrl+R` / `Cmd+R` |
| Stop | `Ctrl+Shift+S` / `Cmd+Shift+S` |
| New File | `Ctrl+N` / `Cmd+N` |
| Save Project | `Ctrl+Shift+S` / `Cmd+Shift+S` |
| Toggle Console | `Ctrl+J` / `Cmd+J` |
| Toggle Explorer | `Ctrl+B` / `Cmd+B` |

---

## Troubleshooting

### Compilation Fails
- Check for syntax errors in the console
- Ensure correct board is selected
- Verify all required libraries are installed

### Simulation Issues
- Click **Reset** to restart simulation
- Check wiring in the canvas
- Verify correct board is selected

### Electrical Simulation
- First use downloads ~39 MB (one-time)
- Toggle off if not needed to save resources
- "Circuit did not converge" = check for shorts/floating nodes

---

## Privacy & Data

- **Local-first**: Projects saved locally as `.vlx` files
- **Account data**: Encrypted, GDPR compliant
- **No tracking**: No analytics without consent
- **Self-hosted**: Full data control on your server

---

## Support

- **Documentation**: https://velxio.dev/docs
- **Issues**: https://github.com/Samcel12/velxio_multi_user/issues
- **Community**: Discord/Forum links on website