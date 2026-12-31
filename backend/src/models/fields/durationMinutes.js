export function durationMinutesField() {
  return {
    type: Number,
    required: true,
    default: 120,
    min: 1,
    max: 10080,
    validate: {
      validator: Number.isInteger,
      message: "Duration must be an integer",
    },
  };
}
