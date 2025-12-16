"use strict";

var keyInput   = document.getElementById("keyInput");
var inputText  = document.getElementById("inputText");
var outputText = document.getElementById("outputText");
var statusBox  = document.getElementById("status");
var Rounds = 12;
var KeyBytes = 16;
var BlockSize = 8;
var P = 0xB7E15163;
var Q = 0x9E3779B9;


function rotateLeft(x, y) {
    return ((x << (y & 31)) | (x >>> (32 - (y & 31)))) >>> 0;
}

function rotateRight(x, y) {
    return ((x >>> (y & 31)) | (x << (32 - (y & 31)))) >>> 0;
}

function getKeyBytes(text) {
    var encoder = new TextEncoder();
    var keyUtf8Bytes = encoder.encode(text);
    var key = new Uint8Array(KeyBytes);

    for (var i = 0; i < KeyBytes; i++) {
        if (i < keyUtf8Bytes.length) {
            key[i] = keyUtf8Bytes[i];
        } else {
            key[i] = 0;
        }
    }
    return key;
}


function padData(data) {
    var pad = BlockSize - (data.length % BlockSize);
    var out = new Uint8Array(data.length + pad);

    for (var i = 0; i < data.length; i++) {
        out[i] = data[i];
    }
    for (var j = data.length; j < out.length; j++) {
        out[j] = pad;
    }
    return out;
}

function unpadData(data) {
    var pad = data[data.length - 1];
    return data.slice(0, data.length - pad);
}


function expandKey(key) {
    var L = new Uint32Array(4);
    var i;

    for (i = 0; i < KeyBytes; i++) {
        L[i >> 2] |= key[i] << (8 * (i % 4));
    }

    var S = new Uint32Array(2 * (Rounds + 1));
    S[0] = P;

    for (i = 1; i < S.length; i++) {
        S[i] = (S[i - 1] + Q) >>> 0;
    }

    var A = 0, B = 0;
    var iS = 0, iL = 0;

    for (i = 0; i < 3 * S.length; i++) {
        A = S[iS] = rotateLeft(S[iS] + A + B, 3);
        B = L[iL] = rotateLeft(L[iL] + A + B, A + B);
        iS = (iS + 1) % S.length;
        iL = (iL + 1) % L.length;
    }

    return S;
}


function encryptBlock(block, S) {
    var A = block[0] | (block[1]<<8) | (block[2]<<16) | (block[3]<<24);
    var B = block[4] | (block[5]<<8) | (block[6]<<16) | (block[7]<<24);

    A = (A + S[0]) >>> 0;
    B = (B + S[1]) >>> 0;

    for (var i = 1; i <= Rounds; i++) {
        A = (rotateLeft(A ^ B, B) + S[2*i]) >>> 0;
        B = (rotateLeft(B ^ A, A) + S[2*i+1]) >>> 0;
    }

    return new Uint8Array([
        A, A>>8, A>>16, A>>24,
        B, B>>8, B>>16, B>>24
    ]);
}

function decryptBlock(block, S) {
    var A = block[0] | (block[1]<<8) | (block[2]<<16) | (block[3]<<24);
    var B = block[4] | (block[5]<<8) | (block[6]<<16) | (block[7]<<24);

    for (var i = Rounds; i >= 1; i--) {
        B = rotateRight(B - S[2*i+1], A) ^ A;
        A = rotateRight(A - S[2*i], B) ^ B;
    }

    B = (B - S[1]) >>> 0;
    A = (A - S[0]) >>> 0;

    return new Uint8Array([
        A, A>>8, A>>16, A>>24,
        B, B>>8, B>>16, B>>24
    ]);
}


function encrypt() {
    var key = getKeyBytes(keyInput.value);
    var text = inputText.value;

    var encoder = new TextEncoder();
    var data = padData(encoder.encode(text));
    var S = expandKey(key);

    var result = new Uint8Array(data.length);

    for (var i = 0; i < data.length; i += BlockSize) {
        var block = data.slice(i, i + BlockSize);
        var encBlock = encryptBlock(block, S);

        for (var j = 0; j < BlockSize; j++) {
            result[i + j] = encBlock[j];
        }
    }

    outputText.value =
        btoa(String.fromCharCode.apply(null, result));
    
}


function decrypt() {
    var key = getKeyBytes(keyInput.value);
    var cipherText = inputText.value;

    var raw = atob(cipherText);
    var data = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) {
        data[i] = raw.charCodeAt(i);
    }

    var S = expandKey(key);
    var plain = new Uint8Array(data.length);

    for (i = 0; i < data.length; i += BlockSize) {
        var block = data.slice(i, i + BlockSize);
        var decBlock = decryptBlock(block, S);

        for (var j = 0; j < BlockSize; j++) {
            plain[i + j] = decBlock[j];
        }
    }

    var decoder = new TextDecoder();
    outputText.value = decoder.decode(unpadData(plain));
    
}
