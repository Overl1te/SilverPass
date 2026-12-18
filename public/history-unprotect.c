#include <windows.h>
#include <wincrypt.h>
#include <stdio.h>
#include <fcntl.h>
#include <io.h>
int main(void) {
    unsigned char buf[65536]; size_t n;
    _setmode(_fileno(stdin), _O_BINARY); _setmode(_fileno(stdout), _O_BINARY);
    n = fread(buf, 1, sizeof(buf), stdin);
    if (!n || n == sizeof(buf)) return 1;
    DATA_BLOB in = {(DWORD)n, buf}, out = {0, NULL};
    if (!CryptUnprotectData(&in, NULL, NULL, NULL, NULL, CRYPTPROTECT_UI_FORBIDDEN, &out)) return 2;
    if (fwrite(out.pbData, 1, out.cbData, stdout) != out.cbData) { LocalFree(out.pbData); return 3; }
    SecureZeroMemory(out.pbData, out.cbData); LocalFree(out.pbData); return 0;
}
