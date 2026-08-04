import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App as AntdApp, ConfigProvider, theme } from "antd";
import zhCN from "antd/locale/zh_CN";
import App from "./App";
import "./index.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
    throw new Error("Root element was not found");
}

createRoot(rootElement).render(
    <StrictMode>
        <ConfigProvider
            locale={zhCN}
            theme={{
                algorithm: theme.darkAlgorithm,
                token: {
                    colorPrimary: "#6577ff",
                    borderRadius: 6,
                    fontSize: 13,
                    controlHeight: 30,
                },
            }}
        >
            <AntdApp>
                <App />
            </AntdApp>
        </ConfigProvider>
    </StrictMode>,
);