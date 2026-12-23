import React from "react";
import "bootstrap";
import "bootstrap/dist/css/bootstrap.min.css";
import {
  Button,
  Space,
  Form,
  Input,
  Typography,
  Divider,
  List,
  Tag,
  Popconfirm,
  message,
} from "antd";
import {
  MinusCircleOutlined,
  PlusOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { request } from "./api";

// Destructure
const { Title } = Typography;
const { TextArea } = Input;

function StrategyCreate({ strategies, updateStates }) {
  const [form] = Form.useForm();

  const onFinish = async (values) => {
    // Rows that were not saved stay in the form
    const unsaved = [];
    for (const strategy of values.strategies || []) {
      try {
        await request("api/strategy/", "POST", strategy);
      } catch (error) {
        message.error(error.message);
        unsaved.push(strategy);
      }
    }
    form.setFieldsValue({ strategies: unsaved });
    await updateStates();
  };

  const [loadings, setLoadings] = React.useState([]);

  const handleDelete = async (strategy_id) => {
    const setLoading = (loading) =>
      setLoadings((prevLoadings) => {
        const newLoadings = [...prevLoadings];
        newLoadings[strategy_id] = loading;
        return newLoadings;
      });

    setLoading(true);
    try {
      await request(`api/strategy/${strategy_id}/`, "DELETE");
    } catch (error) {
      message.error(error.message);
    }
    setLoading(false);
    updateStates();
  };

  return (
    <>
      <Divider orientation="left">
        <Title level={3}>New Strategy</Title>
      </Divider>
      <Form
        form={form}
        layout="horizontal"
        size="small"
        onFinish={onFinish}
        autoComplete="off"
      >
        <List
          header={
            <>
              <Divider orientation="left" className="pb-1 mb-0">
                Strategy
              </Divider>
            </>
          }
          footer={
            <>
              <Form.List name="strategies">
                {(fields, { add, remove }) => (
                  <>
                    {fields.map((field) => (
                      <Space
                        key={field.key}
                        className="d-flex flex-row align-items-center justify-content-between py-1 my-1"
                      >
                        <div className="d-flex flex-row flex-wrap flex-lg-nowrap align-items-center justify-content-around">
                          <Form.Item
                            {...field}
                            key={[field.name, "name"]}
                            label="Name"
                            name={[field.name, "name"]}
                            className="pe-3"
                          >
                            <Input />
                          </Form.Item>
                          <Form.Item
                            {...field}
                            key={[field.name, "description"]}
                            label="Description"
                            name={[field.name, "description"]}
                          >
                            <TextArea rows={2} />
                          </Form.Item>
                        </div>
                        <MinusCircleOutlined
                          className="py-0 my-0 pb-2"
                          onClick={() => remove(field.name)}
                        />
                      </Space>
                    ))}
                    <Form.Item>
                      <Button
                        type="dashed"
                        className="d-flex justify-content-center mt-3"
                        onClick={() => {
                          add();
                        }}
                        block
                      >
                        <PlusOutlined className="pt-1" /> Add Strategy
                      </Button>
                    </Form.Item>
                  </>
                )}
              </Form.List>
              <Button type="primary" size="big" htmlType="submit" block>
                Submit
              </Button>
            </>
          }
          bordered
          dataSource={strategies}
          renderItem={(item) => (
            <List.Item className="d-flex flex-wrap justify-content-between">
              {item.length !== 0 ? (
                <>
                  <div className="d-flex flex-wrap align-items-center justify-content-between">
                    <Tag color="blue" style={{ fontSize: 13 }}>
                      {item.name}
                    </Tag>
                    <Typography.Text style={{ fontSize: 13 }}>
                      {":  " + item.description}
                    </Typography.Text>
                  </div>
                  <Popconfirm
                    title="Delete this strategy?"
                    description="Its logs and laps are deleted too."
                    okText="Delete"
                    onConfirm={() => {
                      handleDelete(item.id);
                    }}
                  >
                    <Button
                      danger
                      type="text"
                      size="small"
                      icon={<DeleteOutlined />}
                      loading={loadings[item.id]}
                    />
                  </Popconfirm>
                </>
              ) : null}
            </List.Item>
          )}
          className="mb-4"
        />
      </Form>
    </>
  );
}

export default StrategyCreate;
