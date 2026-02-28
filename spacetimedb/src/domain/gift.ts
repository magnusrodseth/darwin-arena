const ENERGY_CAP = 100;

export function validateGift(
  amount: number,
  senderEnergy: number
): { valid: boolean; error?: string } {
  if (amount <= 0) {
    return { valid: false, error: 'Gift amount must be at least 1' };
  }
  if (amount > senderEnergy) {
    return { valid: false, error: 'Insufficient energy to gift' };
  }
  return { valid: true };
}

export function resolveGift(
  senderEnergy: number,
  recipientEnergy: number,
  amount: number
): { newSenderEnergy: number; newRecipientEnergy: number } {
  return {
    newSenderEnergy: senderEnergy - amount,
    newRecipientEnergy: Math.min(recipientEnergy + amount, ENERGY_CAP),
  };
}
