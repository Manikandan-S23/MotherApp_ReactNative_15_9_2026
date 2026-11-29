import Toast from "react-native-toast-message";

export const showSuccess = (title: string, message?: string): void =>
  Toast.show({ type: "success", text1: title, text2: message, position: "top" });

export const showError = (title: string, message?: string): void =>
  Toast.show({ type: "error", text1: title, text2: message, position: "top" });

export const showInfo = (title: string, message?: string): void =>
  Toast.show({ type: "info", text1: title, text2: message, position: "top" });