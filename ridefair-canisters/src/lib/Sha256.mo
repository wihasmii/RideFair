// SHA-256 for on-chain receipt proofs (pure Motoko, no external deps).
import Array "mo:base/Array";
import Blob "mo:base/Blob";
import Nat "mo:base/Nat";
import Nat32 "mo:base/Nat32";
import Nat64 "mo:base/Nat64";
import Nat8 "mo:base/Nat8";
import Text "mo:base/Text";
import Hex "./Hex";

module {
  private let K : [Nat32] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  // SHA-256 uses 32-bit wrapping addition; plain Nat32 `+` traps on overflow.
  private let MOD32 : Nat = 4_294_967_296;

  private func add32(a : Nat32, b : Nat32) : Nat32 {
    Nat32.fromNat((Nat32.toNat(a) + Nat32.toNat(b)) % MOD32)
  };

  private func rotr(n : Nat32, b : Nat) : Nat32 {
    Nat32.bitshiftRight(n, Nat32.fromNat(b)) | Nat32.bitshiftLeft(n, Nat32.fromNat(32 - b))
  };

  private func ch(x : Nat32, y : Nat32, z : Nat32) : Nat32 {
    (x & y) ^ ((^x) & z)
  };

  private func maj(x : Nat32, y : Nat32, z : Nat32) : Nat32 {
    (x & y) ^ (x & z) ^ (y & z)
  };

  private func bigSigma0(x : Nat32) : Nat32 {
    rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22)
  };

  private func bigSigma1(x : Nat32) : Nat32 {
    rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25)
  };

  private func smallSigma0(x : Nat32) : Nat32 {
    rotr(x, 7) ^ rotr(x, 18) ^ Nat32.bitshiftRight(x, Nat32.fromNat(3))
  };

  private func smallSigma1(x : Nat32) : Nat32 {
    rotr(x, 17) ^ rotr(x, 19) ^ Nat32.bitshiftRight(x, Nat32.fromNat(10))
  };

  private func bytesToNat32Be(bytes : [Nat8], offset : Nat) : Nat32 {
    Nat32.fromNat(
      Nat8.toNat(bytes[offset]) * 16777216 + Nat8.toNat(bytes[offset + 1]) * 65536 +
      Nat8.toNat(bytes[offset + 2]) * 256 + Nat8.toNat(bytes[offset + 3])
    )
  };

  private func nat32ToBytesBe(n : Nat32) : [Nat8] {
    let v = Nat32.toNat(n);
    [
      Nat8.fromNat(v / 16777216),
      Nat8.fromNat((v / 65536) % 256),
      Nat8.fromNat((v / 256) % 256),
      Nat8.fromNat(v % 256),
    ]
  };

  private func padMessage(message : [Nat8]) : [Nat8] {
    let bitLen = Nat64.fromNat(message.size() * 8);
    let padLen = (56 - (message.size() + 1) % 64 + 64) % 64;
    let totalLen = message.size() + 1 + padLen + 8;
    let padded = Array.init<Nat8>(totalLen, 0);
    var i = 0;
    for (b in message.vals()) {
      padded[i] := b;
      i += 1;
    };
    padded[i] := 0x80;
    let lenPos = totalLen - 8;
    padded[lenPos] := Nat8.fromNat(Nat64.toNat(Nat64.bitshiftRight(bitLen, 56)) % 256);
    padded[lenPos + 1] := Nat8.fromNat(Nat64.toNat(Nat64.bitshiftRight(bitLen, 48)) % 256);
    padded[lenPos + 2] := Nat8.fromNat(Nat64.toNat(Nat64.bitshiftRight(bitLen, 40)) % 256);
    padded[lenPos + 3] := Nat8.fromNat(Nat64.toNat(Nat64.bitshiftRight(bitLen, 32)) % 256);
    padded[lenPos + 4] := Nat8.fromNat(Nat64.toNat(Nat64.bitshiftRight(bitLen, 24)) % 256);
    padded[lenPos + 5] := Nat8.fromNat(Nat64.toNat(Nat64.bitshiftRight(bitLen, 16)) % 256);
    padded[lenPos + 6] := Nat8.fromNat(Nat64.toNat(Nat64.bitshiftRight(bitLen, 8)) % 256);
    padded[lenPos + 7] := Nat8.fromNat(Nat64.toNat(bitLen) % 256);
    Array.freeze(padded)
  };

  public func hashBytes(message : [Nat8]) : [Nat8] {
    let padded = padMessage(message);
    var h0 : Nat32 = 0x6a09e667;
    var h1 : Nat32 = 0xbb67ae85;
    var h2 : Nat32 = 0x3c6ef372;
    var h3 : Nat32 = 0xa54ff53a;
    var h4 : Nat32 = 0x510e527f;
    var h5 : Nat32 = 0x9b05688c;
    var h6 : Nat32 = 0x1f83d9ab;
    var h7 : Nat32 = 0x5be0cd19;

    var chunk = 0;
    while (chunk < padded.size()) {
      var w = Array.init<Nat32>(64, 0);
      var t = 0;
      while (t < 16) {
        w[t] := bytesToNat32Be(padded, chunk + t * 4);
        t += 1;
      };
      while (t < 64) {
        w[t] := add32(
          add32(smallSigma1(w[t - 2]), w[t - 7]),
          add32(smallSigma0(w[t - 15]), w[t - 16])
        );
        t += 1;
      };

      var a = h0;
      var b = h1;
      var c = h2;
      var d = h3;
      var e = h4;
      var f = h5;
      var g = h6;
      var h = h7;

      t := 0;
      while (t < 64) {
        let t1 = add32(
          add32(add32(add32(h, bigSigma1(e)), ch(e, f, g)), K[t]),
          w[t]
        );
        let t2 = add32(bigSigma0(a), maj(a, b, c));
        h := g;
        g := f;
        f := e;
        e := add32(d, t1);
        d := c;
        c := b;
        b := a;
        a := add32(t1, t2);
        t += 1;
      };

      h0 := add32(h0, a);
      h1 := add32(h1, b);
      h2 := add32(h2, c);
      h3 := add32(h3, d);
      h4 := add32(h4, e);
      h5 := add32(h5, f);
      h6 := add32(h6, g);
      h7 := add32(h7, h);
      chunk += 64;
    };

    Array.append(
      Array.append(nat32ToBytesBe(h0), nat32ToBytesBe(h1)),
      Array.append(
        Array.append(nat32ToBytesBe(h2), nat32ToBytesBe(h3)),
        Array.append(
          Array.append(nat32ToBytesBe(h4), nat32ToBytesBe(h5)),
          Array.append(nat32ToBytesBe(h6), nat32ToBytesBe(h7))
        )
      )
    )
  };

  public func hashText(text : Text) : Text {
    "0x" # Hex.encode(hashBytes(Blob.toArray(Text.encodeUtf8(text))))
  };
};
