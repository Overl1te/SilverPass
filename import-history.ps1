<#
.SYNOPSIS
    Silver Palace — экспорт истории круток (gacha) в трекер.

.DESCRIPTION
    Читает локальную сессию игры, получает токены баннеров и выводит
    строку для импорта в трекер.

.LICENSE
    SPDX-License-Identifier: GPL-3.0-or-later
#>

# ============================================================================
#  Silver Palace — импорт истории круток
#  Copyright (C) 2025  Overl1te
#
#  This program is free software: you can redistribute it and/or modify
#  it under the terms of the GNU General Public License as published by
#  the Free Software Foundation, either version 3 of the License, or
#  (at your option) any later version.
#
#  This program is distributed in the hope that it will be useful,
#  but WITHOUT ANY WARRANTY; without even the implied warranty of
#  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
#  GNU General Public License for more details.
#
#  You should have received a copy of the GNU General Public License
#  along with this program.  If not, see <https://www.gnu.org/licenses/>.
# ============================================================================

param(
    [string]$GameDir = '',
    [string]$ServerId = '',
    [switch]$ShowKeys
)

$script:SdkBaseUrl = 'https://login.elementagames.com/v3/'
$script:SdkServerPub = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEkd8yy112w3su3dipez5r14KmsZ1U7Yz4lWB6KOwQgbSg5i2/c6c1qwPaVvNngZq5TNw6itYAlIn7U5MrLcT5GQ=='
$script:GachaSecret = 'x8flJNZFMnUbEoJtueR2cyr0ytNEfs7h'
$script:ListPath = '/server/index.php/gacha/get_list'

$script:PoolOrder = @('2001', '1001', '3001', '1002', '4001')
$script:PoolNames = @{
    '2001' = 'Ивентовый баннер персонажей'
    '1001' = 'Стандартный баннер персонажей'
    '3001' = 'Ивентовый баннер мотивов'
    '1002' = 'Стандартный баннер мотивов'
    '4001' = 'Баннер новичка'
}
$script:Worlds = @{
    '976' = @{ Region = 'asia'; Name = 'Asia';     TimeOffset = '28800' }
    '977' = @{ Region = 'hmt';  Name = 'HK,MO,TW'; TimeOffset = '28800' }
    '978' = @{ Region = 'eu';   Name = 'Europe';   TimeOffset = '3600'  }
    '979' = @{ Region = 'na';   Name = 'Americas'; TimeOffset = '-18000' }
}

$cryptoSource = @'
using System;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

public static class SpHeCryptoV2
{
    private static readonly byte[] SpkiP256Prefix = new byte[] {
        0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2A, 0x86, 0x48, 0xCE, 0x3D, 0x02, 0x01,
        0x06, 0x08, 0x2A, 0x86, 0x48, 0xCE, 0x3D, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00, 0x04
    };

    [StructLayout(LayoutKind.Sequential)]
    private struct BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO
    {
        public int cbSize;
        public int dwInfoVersion;
        public IntPtr pbNonce;
        public int cbNonce;
        public IntPtr pbAuthData;
        public int cbAuthData;
        public IntPtr pbTag;
        public int cbTag;
        public IntPtr pbMacContext;
        public int cbMacContext;
        public int cbAAD;
        public long cbData;
        public int dwFlags;
    }

    [DllImport("bcrypt.dll", CharSet = CharSet.Unicode)]
    private static extern int BCryptOpenAlgorithmProvider(out IntPtr phAlgorithm, string pszAlgId, string pszImplementation, uint dwFlags);

    [DllImport("bcrypt.dll")]
    private static extern int BCryptCloseAlgorithmProvider(IntPtr hAlgorithm, uint dwFlags);

    [DllImport("bcrypt.dll", CharSet = CharSet.Unicode)]
    private static extern int BCryptSetProperty(IntPtr hObject, string pszProperty, byte[] pbInput, int cbInput, uint dwFlags);

    [DllImport("bcrypt.dll")]
    private static extern int BCryptGenerateSymmetricKey(IntPtr hAlgorithm, out IntPtr phKey, IntPtr pbKeyObject, int cbKeyObject, byte[] pbSecret, int cbSecret, uint dwFlags);

    [DllImport("bcrypt.dll")]
    private static extern int BCryptDestroyKey(IntPtr hKey);

    [DllImport("bcrypt.dll")]
    private static extern int BCryptEncrypt(IntPtr hKey, byte[] pbInput, int cbInput, ref BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO pPaddingInfo, byte[] pbIV, int cbIV, byte[] pbOutput, int cbOutput, out int pcbResult, uint dwFlags);

    [DllImport("bcrypt.dll")]
    private static extern int BCryptDecrypt(IntPtr hKey, byte[] pbInput, int cbInput, ref BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO pPaddingInfo, byte[] pbIV, int cbIV, byte[] pbOutput, int cbOutput, out int pcbResult, uint dwFlags);

    public static void CreateEcdhSession(string serverSpkiB64, out string clientSpkiB64, out byte[] sharedKey)
    {
        byte[] spki = Convert.FromBase64String(serverSpkiB64);
        if (spki.Length != 91) throw new ArgumentException("Unexpected SPKI length: " + spki.Length);

        byte[] serverBlob = new byte[72];
        serverBlob[0] = 0x45; serverBlob[1] = 0x43; serverBlob[2] = 0x4B; serverBlob[3] = 0x31;
        serverBlob[4] = 0x20; serverBlob[5] = 0x00; serverBlob[6] = 0x00; serverBlob[7] = 0x00;
        Buffer.BlockCopy(spki, 27, serverBlob, 8, 64);

        using (CngKey serverKey = CngKey.Import(serverBlob, CngKeyBlobFormat.EccPublicBlob))
        using (ECDiffieHellmanCng ecdh = new ECDiffieHellmanCng(256))
        {
            ecdh.KeyDerivationFunction = ECDiffieHellmanKeyDerivationFunction.Hash;
            ecdh.HashAlgorithm = CngAlgorithm.Sha256;
            sharedKey = ecdh.DeriveKeyMaterial(serverKey);

            byte[] clientBlob = ecdh.PublicKey.ToByteArray();
            if (clientBlob.Length != 72) throw new InvalidOperationException("Unexpected client ECC blob length: " + clientBlob.Length);
            byte[] clientSpki = new byte[91];
            Buffer.BlockCopy(SpkiP256Prefix, 0, clientSpki, 0, 27);
            Buffer.BlockCopy(clientBlob, 8, clientSpki, 27, 64);
            clientSpkiB64 = Convert.ToBase64String(clientSpki);
        }
    }

    public static byte[] AesGcmEncrypt(byte[] key, byte[] nonce, byte[] plaintext)
    {
        IntPtr hAlg = IntPtr.Zero;
        IntPtr hKey = IntPtr.Zero;
        GCHandle hNonce = GCHandle.Alloc(nonce, GCHandleType.Pinned);
        byte[] tag = new byte[16];
        GCHandle hTag = GCHandle.Alloc(tag, GCHandleType.Pinned);
        try
        {
            int st = BCryptOpenAlgorithmProvider(out hAlg, "AES", null, 0);
            if (st != 0) throw new CryptographicException("BCryptOpenAlgorithmProvider failed: 0x" + st.ToString("X8"));
            byte[] mode = Encoding.Unicode.GetBytes("ChainingModeGCM\0");
            st = BCryptSetProperty(hAlg, "ChainingMode", mode, mode.Length, 0);
            if (st != 0) throw new CryptographicException("BCryptSetProperty failed: 0x" + st.ToString("X8"));
            st = BCryptGenerateSymmetricKey(hAlg, out hKey, IntPtr.Zero, 0, key, key.Length, 0);
            if (st != 0) throw new CryptographicException("BCryptGenerateSymmetricKey failed: 0x" + st.ToString("X8"));

            var info = new BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO();
            info.cbSize = Marshal.SizeOf(typeof(BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO));
            info.dwInfoVersion = 1;
            info.pbNonce = hNonce.AddrOfPinnedObject();
            info.cbNonce = nonce.Length;
            info.pbTag = hTag.AddrOfPinnedObject();
            info.cbTag = tag.Length;

            byte[] ct = new byte[plaintext.Length];
            int cbResult = 0;
            st = BCryptEncrypt(hKey, plaintext, plaintext.Length, ref info, null, 0, ct, ct.Length, out cbResult, 0);
            if (st != 0) throw new CryptographicException("BCryptEncrypt failed: 0x" + st.ToString("X8"));

            byte[] result = new byte[nonce.Length + cbResult + tag.Length];
            Buffer.BlockCopy(nonce, 0, result, 0, nonce.Length);
            Buffer.BlockCopy(ct, 0, result, nonce.Length, cbResult);
            Buffer.BlockCopy(tag, 0, result, nonce.Length + cbResult, tag.Length);
            return result;
        }
        finally
        {
            if (hTag.IsAllocated) hTag.Free();
            if (hNonce.IsAllocated) hNonce.Free();
            if (hKey != IntPtr.Zero) BCryptDestroyKey(hKey);
            if (hAlg != IntPtr.Zero) BCryptCloseAlgorithmProvider(hAlg, 0);
        }
    }

    public static byte[] AesGcmDecrypt(byte[] key, byte[] nonceAndCtAndTag)
    {
        if (nonceAndCtAndTag.Length < 28) throw new CryptographicException("Ciphertext too short");
        byte[] nonce = new byte[12];
        int ctLen = nonceAndCtAndTag.Length - 28;
        byte[] ct = new byte[ctLen];
        byte[] tag = new byte[16];
        Buffer.BlockCopy(nonceAndCtAndTag, 0, nonce, 0, 12);
        Buffer.BlockCopy(nonceAndCtAndTag, 12, ct, 0, ctLen);
        Buffer.BlockCopy(nonceAndCtAndTag, 12 + ctLen, tag, 0, 16);

        IntPtr hAlg = IntPtr.Zero;
        IntPtr hKey = IntPtr.Zero;
        GCHandle hNonce = GCHandle.Alloc(nonce, GCHandleType.Pinned);
        GCHandle hTag = GCHandle.Alloc(tag, GCHandleType.Pinned);
        try
        {
            int st = BCryptOpenAlgorithmProvider(out hAlg, "AES", null, 0);
            if (st != 0) throw new CryptographicException("BCryptOpenAlgorithmProvider failed: 0x" + st.ToString("X8"));
            byte[] mode = Encoding.Unicode.GetBytes("ChainingModeGCM\0");
            st = BCryptSetProperty(hAlg, "ChainingMode", mode, mode.Length, 0);
            if (st != 0) throw new CryptographicException("BCryptSetProperty failed: 0x" + st.ToString("X8"));
            st = BCryptGenerateSymmetricKey(hAlg, out hKey, IntPtr.Zero, 0, key, key.Length, 0);
            if (st != 0) throw new CryptographicException("BCryptGenerateSymmetricKey failed: 0x" + st.ToString("X8"));

            var info = new BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO();
            info.cbSize = Marshal.SizeOf(typeof(BCRYPT_AUTHENTICATED_CIPHER_MODE_INFO));
            info.dwInfoVersion = 1;
            info.pbNonce = hNonce.AddrOfPinnedObject();
            info.cbNonce = nonce.Length;
            info.pbTag = hTag.AddrOfPinnedObject();
            info.cbTag = tag.Length;

            byte[] pt = new byte[ctLen];
            int cbResult = 0;
            st = BCryptDecrypt(hKey, ct, ctLen, ref info, null, 0, pt, pt.Length, out cbResult, 0);
            if (st != 0) throw new CryptographicException("BCryptDecrypt failed: 0x" + st.ToString("X8"));
            if (cbResult == pt.Length) return pt;
            byte[] trimmed = new byte[cbResult];
            Buffer.BlockCopy(pt, 0, trimmed, 0, cbResult);
            return trimmed;
        }
        finally
        {
            if (hTag.IsAllocated) hTag.Free();
            if (hNonce.IsAllocated) hNonce.Free();
            if (hKey != IntPtr.Zero) BCryptDestroyKey(hKey);
            if (hAlg != IntPtr.Zero) BCryptCloseAlgorithmProvider(hAlg, 0);
        }
    }

    public static uint Crc32(byte[] data, int offset, int count)
    {
        uint crc = 0xFFFFFFFFu;
        int end = offset + count;
        for (int i = offset; i < end; i++)
        {
            crc ^= data[i];
            for (int j = 0; j < 8; j++)
            {
                crc = (crc & 1u) != 0 ? (crc >> 1) ^ 0xEDB88320u : (crc >> 1);
            }
        }
        return ~crc;
    }
}
'@

function Read-FileShared {
    param([string]$Path)
    $fs = New-Object System.IO.FileStream($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    try {
        $ms = New-Object System.IO.MemoryStream
        try {
            $fs.CopyTo($ms)
            return ,$ms.ToArray()
        } finally { $ms.Dispose() }
    } finally { $fs.Dispose() }
}

function Read-Varint {
    param([byte[]]$Bytes, [ref]$Pos)
    [long]$res = 0
    [int]$shift = 0
    while ($Pos.Value -lt $Bytes.Length) {
        [byte]$b = $Bytes[$Pos.Value]
        $Pos.Value++
        $res = $res -bor ([long]($b -band 0x7F) -shl $shift)
        $shift += 7
        if ($b -lt 0x80) { return $res }
    }
    return $res
}

function Read-HeKv {
    param([string]$DataDir)
    $kvBytes = Read-FileShared (Join-Path $DataDir 'HeSDK')
    $crcBytes = Read-FileShared (Join-Path $DataDir 'HeSDK.crc')
    if ($crcBytes.Length -lt 36 -or $kvBytes.Length -lt 8) { return @{} }
    $ver = [BitConverter]::ToUInt32($crcBytes, 4)
    [uint32]$size = 0
    if ($ver -ge 4) {
        $digest0 = [BitConverter]::ToUInt32($crcBytes, 0)
        $sz28 = [BitConverter]::ToUInt32($crcBytes, 28)
        $sz32 = [BitConverter]::ToUInt32($crcBytes, 32)
        if ($sz28 -gt 0 -and (4 + [int64]$sz28) -le $kvBytes.Length) {
            if (('SpHeCryptoV2' -as [type]) -and ([SpHeCryptoV2]::Crc32($kvBytes, 4, [int]$sz28) -eq $digest0)) {
                $size = $sz28
            } elseif ($sz32 -gt 0 -and $crcBytes.Length -ge 40 -and (4 + [int64]$sz32) -le $kvBytes.Length -and
                      ('SpHeCryptoV2' -as [type]) -and ([SpHeCryptoV2]::Crc32($kvBytes, 4, [int]$sz32) -eq [BitConverter]::ToUInt32($crcBytes, 36))) {
                $size = $sz32
            } else {
                $size = $sz28
            }
        } elseif ($sz32 -gt 0 -and (4 + [int64]$sz32) -le $kvBytes.Length) {
            $size = $sz32
        }
    } else {
        $size = [BitConverter]::ToUInt32($kvBytes, 0)
    }
    if ($size -eq 0) { $size = [uint32]([Math]::Max(0, $kvBytes.Length - 4)) }
    $end = [Math]::Min($kvBytes.Length, 4 + [int]$size)
    $pos = 4
    $null = Read-Varint -Bytes $kvBytes -Pos ([ref]$pos)
    $items = @{}
    while ($pos -lt $end) {
        $kl = [int](Read-Varint -Bytes $kvBytes -Pos ([ref]$pos))
        if ($kl -le 0 -or $kl -gt 300 -or ($pos + $kl) -gt $end) { break }
        $k = [System.Text.Encoding]::UTF8.GetString($kvBytes, $pos, $kl)
        $pos += $kl
        $vl = [int](Read-Varint -Bytes $kvBytes -Pos ([ref]$pos))
        if ($vl -lt 0 -or ($pos + $vl) -gt $end) { break }
        $v = New-Object byte[] $vl
        if ($vl -gt 0) { [Buffer]::BlockCopy($kvBytes, $pos, $v, 0, $vl) }
        $pos += $vl
        $items[$k] = $v
    }
    return $items
}

function Read-KvString {
    param([byte[]]$Val)
    if ($null -eq $Val -or $Val.Length -eq 0) { return '' }
    $pos = 0
    $n = [int](Read-Varint -Bytes $Val -Pos ([ref]$pos))
    if ($n -le 0 -or ($pos + $n) -gt $Val.Length) { return '' }
    return [System.Text.Encoding]::UTF8.GetString($Val, $pos, $n)
}

function Decrypt-HeOneKey {
    param([string]$DataDir, [byte[]]$Val)
    $mkEnc = Read-FileShared (Join-Path $DataDir '.kv_mk.bin')
    $mk = [System.Security.Cryptography.ProtectedData]::Unprotect($mkEnc, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { $hashBytes = $sha.ComputeHash($mk) } finally { $sha.Dispose() }
    $hex = -join ($hashBytes | ForEach-Object { $_.ToString('x2') })
    $aesKey = [System.Text.Encoding]::ASCII.GetBytes($hex.Substring(0, 24))
    $aesIv  = [System.Text.Encoding]::ASCII.GetBytes($hex.Substring(24, 16))
    $b64 = Read-KvString $Val
    $raw = [Convert]::FromBase64String($b64)
    $aes = [System.Security.Cryptography.Aes]::Create()
    try {
        $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
        $aes.Key = $aesKey
        $aes.IV = $aesIv
        $dec = $aes.CreateDecryptor()
        try {
            $pt = $dec.TransformFinalBlock($raw, 0, $raw.Length)
            return ([System.Text.Encoding]::UTF8.GetString($pt) | ConvertFrom-Json)
        } finally { $dec.Dispose() }
    } finally { $aes.Dispose() }
}

function Get-DeviceUdid {
    $regPaths = @(
        'HKLM:\Software\Happyelements\SilverPalaceLauncherGlobal',
        'HKCU:\Software\Happyelements\SilverPalaceLauncherGlobal',
        'HKLM:\Software\WOW6432Node\Happyelements\SilverPalaceLauncherGlobal'
    )
    foreach ($rp in $regPaths) {
        try {
            $val = (Get-ItemProperty -Path $rp -Name 'DeviceUDID' -ErrorAction Stop).DeviceUDID
            if (-not [string]::IsNullOrWhiteSpace($val)) { return [string]$val }
        } catch { }
    }
    return ''
}

function Find-HeDataDir {
    param([string]$ExplicitDir)
    $candidates = @()
    if ($ExplicitDir) {
        $candidates += $ExplicitDir
        $candidates += Join-Path $ExplicitDir 'SilverPalace\Saved\HeSDKGlobal\Data'
        $candidates += Join-Path $ExplicitDir 'Saved\HeSDKGlobal\Data'
    }
    foreach ($launcher in @('SilverPalaceLauncherGlobal', 'SilverPalaceLauncherGoogle', 'SilverPalaceLauncherEpic')) {
        $binding = Join-Path $env:APPDATA "$launcher\game_install_binding.conf.dat"
        if (Test-Path -LiteralPath $binding) {
            $text = Get-Content -LiteralPath $binding -Raw
            $matches = [regex]::Matches($text, '"(?:SilverPalacer?Path|InstallPath|GamePath)"\s*:\s*"((?:\\.|[^"\\])+)"')
            foreach ($match in $matches) {
                $game = $match.Groups[1].Value.Replace('\\', '\')
                $candidates += Join-Path $game 'SilverPalace\Saved\HeSDKGlobal\Data'
            }
        }
    }
    $candidates += Join-Path $env:LOCALAPPDATA 'SilverPalace\Saved\HeSDKGlobal\Data'
    foreach ($dir in $candidates | Select-Object -Unique) {
        if ((Test-Path -LiteralPath (Join-Path $dir 'HeSDK')) -and
            (Test-Path -LiteralPath (Join-Path $dir 'HeSDK.crc')) -and
            (Test-Path -LiteralPath (Join-Path $dir '.kv_mk.bin'))) {
            $items = Read-HeKv $dir
            if ($items.ContainsKey('HeSDKAccount.HeSDKUserInfo_onekey')) {
                return @{ Dir = $dir; Items = $items }
            }
        }
    }
    throw 'Не удалось найти данные игры. Войдите в игру или укажите её папку через -GameDir.'
}

function Invoke-GameRequest {
    param([scriptblock]$Request)
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        try {
            return & $Request
        } catch {
            $status = $_.Exception.Response.StatusCode
            if ($status -and [int]$status -lt 500 -and [int]$status -ne 429) { throw 'Игровой сервер отклонил запрос. Войдите в игру и попробуйте снова.' }
            if ($attempt -eq 3) { throw 'Игровой сервер не отвечает. Проверьте подключение и попробуйте ещё раз.' }
            Write-Host "  Сервер не ответил. Повторяем запрос ($attempt из 2)..." -ForegroundColor Yellow
            Start-Sleep -Seconds $attempt
        }
    }
}

function Invoke-HeSdkCall {
    param([string]$Path, [hashtable]$BodyObj, [object]$User, [string]$Udid, [string]$GameVersion)
    $clientPub = ''
    [byte[]]$sharedKey = $null
    [SpHeCryptoV2]::CreateEcdhSession($script:SdkServerPub, [ref]$clientPub, [ref]$sharedKey)

    $channelName = if ($User.ChannelName) { [string]$User.ChannelName } else { 'email' }
    $bodyJson = ($BodyObj | ConvertTo-Json -Compress)

    $nonce = New-Object byte[] 12
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($nonce) } finally { $rng.Dispose() }
    $cipherBytes = [SpHeCryptoV2]::AesGcmEncrypt($sharedKey, $nonce, [System.Text.Encoding]::UTF8.GetBytes($bodyJson))
    $cipherB64 = [Convert]::ToBase64String($cipherBytes)

    $headers = @{
        'Lys-Service'               = 'app'
        'Lys-Client-Pub'            = $clientPub
        'lys-request-base64encoded' = 'true'
        'sdk-udid'                  = $Udid
        'sdk-appid'                 = 'silver'
        'sdk-channelname'           = $channelName
        'sdk-gameversion'           = $(if ($GameVersion) { $GameVersion } else { '1.0.1.0' })
        'sdk-platform'              = 'windows'
        'Lys-TraceId'               = ([Guid]::NewGuid().ToString('N'))
        'Lys-DcAppId'               = 'silver_pcen_prod'
        'Lys-SessionId'             = ([Guid]::NewGuid().ToString('N').ToUpper())
        'Lys-PageSource'            = 'login'
    }

    $resp = Invoke-GameRequest { Invoke-RestMethod -Uri ($script:SdkBaseUrl + $Path) -Method Post -ContentType 'application/json' -Headers $headers -Body $cipherB64 -TimeoutSec 20 -ErrorAction Stop }
    if ($null -eq $resp) { return @{ Ok = $false; Code = -1; Message = 'Empty response' } }
    if ($resp.code -ne 0) { return @{ Ok = $false; Code = $resp.code; Message = [string]$resp.message } }

    $decBytes = [SpHeCryptoV2]::AesGcmDecrypt($sharedKey, [Convert]::FromBase64String([string]$resp.data))
    $data = ([System.Text.Encoding]::UTF8.GetString($decBytes) | ConvertFrom-Json)
    return @{ Ok = $true; Data = $data }
}

function Invoke-HeAuthorize {
    param([object]$User, [string]$Udid, [string]$GameVersion)
    $channelName = if ($User.ChannelName) { [string]$User.ChannelName } else { 'email' }
    $bodyObj = @{
        channelToken = [string]$User.ChannelToken
        heiToken     = [string]$User.HeiToken
        udid         = $Udid
        channelName  = $channelName
    }
    $res = Invoke-HeSdkCall -Path 'api/v3/passport/authorize' -BodyObj $bodyObj -User $User -Udid $Udid -GameVersion $GameVersion
    if (-not $res.Ok) { return $res }
    if (-not $res.Data -or [string]::IsNullOrWhiteSpace([string]$res.Data.ticket)) {
        return @{ Ok = $false; Code = -2; Message = 'Missing ticket' }
    }
    return @{ Ok = $true; Ticket = [string]$res.Data.ticket }
}

function Get-PoolToken {
    param(
        [string]$GachaHost,
        [string]$Region,
        [string]$TimeOffset,
        [string]$PoolId,
        [string]$RoleId,
        [string]$WorldId,
        [string]$UserId,
        [string]$Udid,
        [string]$Ticket
    )
    $ts = [int64]([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
    $p = [ordered]@{
        inapp      = '1'
        lang       = 'c_en'
        packtype   = 'release'
        pool_id    = $PoolId
        region     = $Region
        role_id    = $RoleId
        ticket     = $Ticket
        timeoffset = $TimeOffset
        timestamp  = "$ts"
        udid       = $Udid
        user_id    = $UserId
        world_id   = $WorldId
    }
    $parts = @()
    foreach ($k in $p.Keys) {
        $parts += "$k=$([Uri]::EscapeDataString([string]$p[$k]))"
    }
    $formatted = $parts -join '&'
    $md5 = [System.Security.Cryptography.MD5]::Create()
    try { $signBytes = $md5.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($formatted + $script:GachaSecret)) } finally { $md5.Dispose() }
    $sign = -join ($signBytes | ForEach-Object { $_.ToString('x2') })

    $url = "https://$GachaHost/gacha/redirect?$formatted&sign=$sign"
    $resp = Invoke-GameRequest { Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 20 -ErrorAction Stop }
    $m = [regex]::Match([string]$resp.Content, 'GACHA_ACCESS_TOKEN\s*=\s*"([^"]+)"')
    if (-not $m.Success) { return '' }
    return $m.Groups[1].Value
}


function Export-History {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Add-Type -AssemblyName System.Security
    if (-not ('SpHeCryptoV2' -as [type])) {
        if ($PSVersionTable.PSVersion.Major -ge 7) {
            Add-Type -TypeDefinition $cryptoSource -Language CSharp -IgnoreWarnings -WarningAction SilentlyContinue
        } else {
            Add-Type -TypeDefinition $cryptoSource -Language CSharp
        }
    }
    $found = Find-HeDataDir $GameDir
    if (-not $found.Dir) { throw 'Не удалось найти данные игры. Войдите в игру и запустите скрипт снова.' }
    $items = $found.Items
    $user = Decrypt-HeOneKey $found.Dir $items['HeSDKAccount.HeSDKUserInfo_onekey']
    $udid = Get-DeviceUdid
    $roleId = Read-KvString $items['HeSDKUserInfo.HeSDKGameRoleId']
    $worldId = Read-KvString $items['HeSDKUserInfo.HeSDKGameServerId']
    $userId = Read-KvString $items['HeSDKUserInfo.HeSDKGameUserId']
    $version = Read-KvString $items['HeSDKMetaInfo.LastVersion']
    if (-not $userId) { $userId = [string]$user.SdkUid }
    if ($ServerId -and $ServerId -ne $worldId) { throw 'Сначала войдите в игре на нужный сервер.' }
    $world = $script:Worlds[$worldId]
    if (-not $world -or -not $roleId -or -not $userId -or -not $udid) { throw 'Не удалось прочитать игровую сессию. Войдите в игру и попробуйте снова.' }
    $gachaHost = "pd-release-$($world.Region)-gacha.silverpalacegame.com"
    $tokens = New-Object 'System.Collections.Generic.List[string]'
    $completed = 0
    foreach ($poolId in $script:PoolOrder) {
        Write-Progress -Activity 'Получаем ключи баннеров' -Status $script:PoolNames[$poolId] -PercentComplete ($completed * 100 / $script:PoolOrder.Count)
        Write-Host "  · $($script:PoolNames[$poolId])" -ForegroundColor Cyan
        $auth = Invoke-HeAuthorize -User $user -Udid $udid -GameVersion $version
        if (-not $auth.Ok) { throw "Не удалось войти в игровую сессию (код $($auth.Code)). Войдите в игру снова." }
        $token = Get-PoolToken -GachaHost $gachaHost -Region $world.Region -TimeOffset $world.TimeOffset -PoolId $poolId -RoleId $roleId -WorldId $worldId -UserId $userId -Udid $udid -Ticket $auth.Ticket
        if (-not $token) { throw "Не удалось получить доступ к баннеру $($script:PoolNames[$poolId])." }
        $tokens.Add("${poolId}:$token")
        $completed++
        Write-Progress -Activity 'Получаем ключи баннеров' -Status "Готово: $completed из $($script:PoolOrder.Count)" -PercentComplete ($completed * 100 / $script:PoolOrder.Count)
    }
    Write-Progress -Activity 'Получаем ключи баннеров' -Completed
    $result = "$roleId|$worldId|" + ($tokens -join '|')
    Write-Host ''
    try {
        if ($ShowKeys) { throw 'show' }
        Set-Clipboard -Value $result -ErrorAction Stop
        Write-Host 'Готово! Ключи скопированы в буфер обмена.' -ForegroundColor Green
    } catch {
        Write-Host 'Скопируйте строку ниже целиком:' -ForegroundColor Yellow
        Write-Host $result
    }
    Write-Host 'Вставьте ключи в разделе импорта на сайте.' -ForegroundColor White
    Write-Host 'Не передавайте ключи другим: они дают доступ к вашей истории.' -ForegroundColor Gray
}

Write-Host ''
Write-Host '  SILVER PALACE · ИМПОРТ КРУТОК' -ForegroundColor Cyan
Write-Host '  Перенесём историю круток в трекер.' -ForegroundColor Gray
Write-Host ''
Write-Host 'Получаем ключи баннеров...' -ForegroundColor White
try {
    Export-History
} catch {
    Write-Progress -Activity 'Получаем ключи баннеров' -Completed
    Write-Host ''
    Write-Host "Не удалось завершить импорт: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
