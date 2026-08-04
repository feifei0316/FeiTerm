import { Button, Space, Typography } from "antd";
import { TerminalSquare } from "lucide-react";

function App() {
  return (
      <main
          style={{
            width: "100vw",
            height: "100vh",
            display: "grid",
            placeItems: "center",
            background: "#0f1014",
          }}
      >
        <Space direction="vertical" align="center" size={16}>
          <TerminalSquare size={48} />

          <Typography.Title
              level={1}
              style={{
                margin: 0,
              }}
          >
            FeiTerm
          </Typography.Title>

          <Typography.Text type="secondary">
            Modern, fast and lightweight terminal.
          </Typography.Text>

          <Button type="primary">
            新建终端
          </Button>
        </Space>
      </main>
  );
}

export default App;