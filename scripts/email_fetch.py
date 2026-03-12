#!/usr/bin/env python3
"""
email_fetch.py – Kompatibilitaets-Wrapper fuer check_email.py
Der Email-Agent ruft diesen Namen auf. Gibt JSON aus.
"""
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check_email import run

if __name__ == "__main__":
    run(json_output=True)
