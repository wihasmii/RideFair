// Hex encoding for byte arrays (used by receipt proofs).
import Nat8 "mo:base/Nat8";
import Text "mo:base/Text";

module {
  private func nibbleToHex(n : Nat) : Text {
    switch (n) {
      case (0) { "0" };
      case (1) { "1" };
      case (2) { "2" };
      case (3) { "3" };
      case (4) { "4" };
      case (5) { "5" };
      case (6) { "6" };
      case (7) { "7" };
      case (8) { "8" };
      case (9) { "9" };
      case (10) { "a" };
      case (11) { "b" };
      case (12) { "c" };
      case (13) { "d" };
      case (14) { "e" };
      case (15) { "f" };
      case (_) { "0" };
    }
  };

  public func encode(bytes : [Nat8]) : Text {
    var out = "";
    for (b in bytes.vals()) {
      let v = Nat8.toNat(b);
      out #= nibbleToHex(v / 16) # nibbleToHex(v % 16);
    };
    out
  };
};
