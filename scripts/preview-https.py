#!/usr/bin/env python3
"""Serve an exact Fallkartei checkout over private LAN HTTPS for iPhone QA.
Requires Python 3 and mkcert. Only runtime assets are served, never CA keys,
.git, test reports, or other repository files.
"""
import argparse
import hashlib
import http.server
import json
import pathlib
import re
import shutil
import socket
import ssl
import subprocess
import tempfile
import urllib.parse
import ipaddress

ROOT = pathlib.Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--ip", help="Mac's private IPv4 address on the same Wi-Fi as iPhone")
parser.add_argument("--port", type=int, default=8443)
args = parser.parse_args()
ip = args.ip
if not ip:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.connect(("192.0.2.1", 80))
        ip = sock.getsockname()[0]
address = ipaddress.ip_address(ip)
if address.version != 4 or not any(address in ipaddress.ip_network(n) for n in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16")):
    parser.error("Use your Mac's private Wi-Fi IPv4 address with --ip.")
if not shutil.which("mkcert"):
    parser.error("Install mkcert first: brew install mkcert")
sw = (ROOT / "sw.js").read_text(encoding="utf-8")
match = re.search(r"^const HASHES=(.*);$", sw, re.M)
if not match:
    raise SystemExit("Missing build integrity manifest")
hashes = json.loads(match.group(1))
for relative, expected in hashes.items():
    p = ROOT / relative
    if hashlib.sha256(p.read_bytes()).hexdigest() != expected:
        raise SystemExit(f"Build integrity check failed: {relative}")
assets = {pathlib.PurePosixPath(p).as_posix() for p in hashes}
assets.update({"sw.js","manifest.json","episodes.json","rocky-rankings.json",
               "favicon-32.png","icon-192.png","icon-512.png","icon-maskable-192.png",
               "icon-maskable-512.png","apple-touch-icon.png","social-preview.png"})
# The server uses the same content bytes as the checked-out build.
with tempfile.TemporaryDirectory(prefix="fallkartei-preview-") as directory:
    work = pathlib.Path(directory)
    public = work / "public"
    ca = work / "ca"
    public.mkdir()
    ca.mkdir()
    for relative in assets:
        source = ROOT / relative
        target = public / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
    import os
    env = dict(os.environ, CAROOT=str(ca))
    cert, key = work / "server.pem", work / "server-key.pem"
    subprocess.run(["mkcert","-cert-file",str(cert),"-key-file",str(key),ip],env=env,check=True)
    # Copy only the public CA certificate, never the private CA or server key.
    desktop = pathlib.Path.home() / "Desktop"
    desktop.mkdir(exist_ok=True)
    public_ca = desktop / "Fallkartei-Test-CA.cer"
    public_ca.write_bytes(ssl.PEM_cert_to_DER_cert((ca / "rootCA.pem").read_text()))
    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self,*a,**kw):
            super().__init__(*a,directory=str(public),**kw)
        def end_headers(self):
            self.send_header("Cache-Control","no-cache")
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("X-Robots-Tag","noindex, nofollow")
            super().end_headers()
        def list_directory(self,path):
            self.send_error(404)
            return None
    server = http.server.ThreadingHTTPServer((ip,args.port),Handler)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(cert,key)
    server.socket = context.wrap_socket(server.socket,server_side=True)
    print(f"\nVerified build. iPhone URL: https://{ip}:{args.port}/",flush=True)
    print(f"AirDrop ONLY this public certificate: {public_ca}",flush=True)
    print("Keep this Terminal open. Stop with Ctrl+C. Remove the test CA profile from iPhone afterwards.",flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        print("Preview stopped. Temporary private keys removed.",flush=True)
