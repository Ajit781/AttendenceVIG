"use client"

import { createContext, useContext, useState, type ReactNode } from "react"
import CustomAlert, { type AlertConfig } from "@/components/custom-alert"

interface AlertContextType {
  showAlert: (config: Omit<AlertConfig, "onClose">) => void
  showSuccessAlert: (title: string, message?: string, duration?: number) => void
  showErrorAlert: (title: string, message?: string, duration?: number) => void
  showWarningAlert: (title: string, message?: string, duration?: number) => void
  showInfoAlert: (title: string, message?: string, duration?: number) => void
}

const AlertContext = createContext<AlertContextType | undefined>(undefined)

interface AlertProviderProps {
  children: ReactNode
}

export function AlertProvider({ children }: AlertProviderProps) {
  const [alertConfig, setAlertConfig] = useState<AlertConfig | null>(null)
  const [visible, setVisible] = useState(false)

  const showAlert = (config: Omit<AlertConfig, "onClose">) => {
    setAlertConfig({
      ...config,
      onClose: () => {
        setVisible(false)
        setTimeout(() => setAlertConfig(null), 300)
      },
    })
    setVisible(true)
  }

  const showSuccessAlert = (title: string, message?: string, duration = 3000) => {
    showAlert({ type: "success", title, message, duration })
  }

  const showErrorAlert = (title: string, message?: string, duration = 4000) => {
    showAlert({ type: "error", title, message, duration })
  }

  const showWarningAlert = (title: string, message?: string, duration = 3500) => {
    showAlert({ type: "warning", title, message, duration })
  }

  const showInfoAlert = (title: string, message?: string, duration = 3000) => {
    showAlert({ type: "info", title, message, duration })
  }

  const handleClose = () => {
    setVisible(false)
    setTimeout(() => setAlertConfig(null), 300)
  }

  return (
    <AlertContext.Provider
      value={{
        showAlert,
        showSuccessAlert,
        showErrorAlert,
        showWarningAlert,
        showInfoAlert,
      }}
    >
      {children}
      <CustomAlert visible={visible} config={alertConfig} onClose={handleClose} />
    </AlertContext.Provider>
  )
}

export function useCustomAlert() {
  const context = useContext(AlertContext)
  if (context === undefined) {
    throw new Error("useCustomAlert must be used within an AlertProvider")
  }
  return context
}
