import base64
import hashlib
import importlib.util
import json
from pathlib import Path
import struct
import tempfile
import unittest
import zlib
from unittest.mock import patch

from cryptography.hazmat.primitives import padding, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

spec = importlib.util.spec_from_file_location('history_import', Path(__file__).resolve().parents[1] / 'public' / 'import-history-linux.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def packed(value):
    return bytes([len(value)]) + value


class ImportTests(unittest.TestCase):
    def test_store_and_user_decryption(self):
        master = b'test master key'
        digest = hashlib.sha256(master).hexdigest().encode('ascii')
        padder = padding.PKCS7(128).padder()
        data = padder.update(b'{"SdkUid":"42"}') + padder.finalize()
        encryptor = Cipher(algorithms.AES(digest[:24]), modes.CBC(digest[24:40])).encryptor()
        encrypted = base64.b64encode(encryptor.update(data) + encryptor.finalize())
        key = b'HeSDKAccount.HeSDKUserInfo_onekey'
        contents = b'\x00' + packed(key) + packed(packed(encrypted))
        store = struct.pack('<I', len(contents)) + contents
        checksum = struct.pack('<I', zlib.crc32(contents)) + bytes(32)
        items = module.parse_store(store, checksum)
        self.assertEqual(module.load_user(items, master), {'SdkUid': '42'})

    def test_finds_session_and_its_prefix(self):
        with tempfile.TemporaryDirectory() as temp:
            prefix = Path(temp) / 'prefix'
            (prefix / 'drive_c').mkdir(parents=True)
            (prefix / 'user.reg').touch()
            session = prefix / 'drive_c' / 'game' / 'Saved' / 'HeSDKGlobal' / 'Data'
            session.mkdir(parents=True)
            for name in ('HeSDK', 'HeSDK.crc', '.kv_mk.bin'):
                (session / name).touch()
            prefixes = set()
            sessions = module.discover([Path(temp)], prefixes)
            self.assertEqual(sessions, {session.resolve()})
            self.assertEqual(prefixes, {prefix.resolve()})
            candidates = module.session_candidates(sessions, prefixes)
            self.assertEqual([(item[0], item[1]) for item in candidates], [(session.resolve(), prefix.resolve())])

    def test_ticket_exchange_uses_compatible_encryption(self):
        server = ec.generate_private_key(ec.SECP256R1())
        server_public = base64.b64encode(server.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
        class Response:
            def __init__(self, payload): self.payload = payload
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def read(self, *args): return self.payload
        def respond(request, timeout, context):
            self.assertEqual(timeout, 20)
            self.assertIsNotNone(context)
            client = serialization.load_der_public_key(base64.b64decode(request.get_header('Lys-client-pub')))
            shared = hashlib.sha256(server.exchange(ec.ECDH(), client)).digest()
            data = base64.b64decode(request.data)
            body = json.loads(AESGCM(shared).decrypt(data[:12], data[12:], None))
            self.assertEqual(body['channelToken'], 'channel')
            nonce = b'123456789012'
            encrypted = nonce + AESGCM(shared).encrypt(nonce, b'{"ticket":"ticket"}', None)
            return Response(json.dumps({'code': 0, 'data': base64.b64encode(encrypted).decode()}).encode())
        with patch.object(module, 'SERVER_KEY', server_public), patch.object(module.urllib.request, 'urlopen', side_effect=respond):
            self.assertEqual(module.get_ticket({'ChannelToken': 'channel'}, 'device', '1'), 'ticket')

    def test_malformed_store_is_rejected(self):
        with self.assertRaises(ValueError):
            module.parse_store(b'bad', bytes(36))


if __name__ == '__main__':
    unittest.main()
