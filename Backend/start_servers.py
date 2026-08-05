"""
Convenience script to start AD.ai Chat API (system.py) on Port 8000.
Authentication is handled client-side via Supabase.
"""

import os
import sys
import subprocess
import time

backend_dir = os.path.dirname(os.path.abspath(__file__))

print("==================================================")
print("          AD.ai Backend Server Launcher           ")
print("==================================================")
print(f"Directory: {backend_dir}")
print("Starting Chat API (port 8000)...\n")

p1 = subprocess.Popen([sys.executable, "system.py"], cwd=backend_dir)

try:
    p1.wait()
except KeyboardInterrupt:
    print("\nStopping backend server...")
    p1.terminate()

