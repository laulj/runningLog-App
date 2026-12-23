import React from "react";
import "bootstrap";
import "bootstrap/dist/css/bootstrap.min.css";
import {
  Button,
  DatePicker,
  Space,
  Form,
  Input,
  InputNumber,
  Select,
  Typography,
  Empty,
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
import { localDay } from "./dates";

// Destructure
const { Option } = Select;
const { Title } = Typography;

function LogCreate({
  strategies,
  activeStrat,
  logs,
  updateStates,
  handleStratChange,
}) {
  const [form] = Form.useForm();
  const [logForm, setLogForm] = React.useState([]);
  const [logDateStatus, setLogDateStatus] = React.useState([
    {
      validateStatus: "success",
      errorMsg: null,
    },
  ]);

  React.useEffect(() => {
    // Set the first queried strategy as the default
    form.setFieldsValue({
      Strategy: strategies.length === 0 ? strategies[0].id : activeStrat,
    });
  }, []);

  const validateLogDate = (date) => {
    let validity = true;
    let msg = {};

    logs.map((log) => {
      if (localDay(log.date) === date) {
        validity = false;
        msg = {
          validateStatus: "error",
          errorMsg: `The record on ${date} already exists.`,
        };
      }
    });
    if (validity) {
      msg = {
        validateStatus: "success",
        errorMsg: null,
      };
    }
    return msg;
  };
  React.useEffect(() => {
    /*  
            Compute the date and raise validation error if it is repeating.
            Only one record for each date.
         */
    let tempLogDate = structuredClone(logDateStatus);
    logForm.map((log, index) => {
      if (log.date !== null) {
        tempLogDate[index] = { ...validateLogDate(log.date) };
      } else {
        tempLogDate[index] = {
          validateStatus: "success",
          errorMsg: null,
        };
      }
    });
    setLogDateStatus(tempLogDate);
  }, [logForm]);

  const storeLogFormValues = (values) => {
    /* Pre-process the form values accordingly and store it */
    if ("logs" in values) {
      const tempLogForm = structuredClone(logForm);
      values.logs.forEach((item, index) => {
        if (tempLogForm[index] === undefined) {
          // Insert new item
          if (item !== undefined) {
            if (!("date" in item)) {
              tempLogForm[index] = { date: null };
            } else {
              tempLogForm[index] = {
                date: item.date.format("YYYY-MM-DD"),
              };
            }
          } else {
            tempLogForm[index] = { date: null };
          }
        } else {
          // Update item
          if (item !== undefined) {
            if ("date" in item) {
              tempLogForm[index].date = item.date.format("YYYY-MM-DD");
            }
          }
        }
      });
      setLogForm(tempLogForm);
    }
  };

  const onValuesChange = (values) => {
    storeLogFormValues(values);
  };

  const onFinish = async (values) => {
    // Rows that were not saved stay in the form
    const unsaved = [];
    for (const log of values.logs || []) {
      const { validateStatus } = validateLogDate(log.date.format("YYYY-MM-DD"));
      if (validateStatus !== "success") {
        unsaved.push(log);
      } else {
        try {
          await request("api/log/", "POST", {
            ...log,
            strategy: `/api/strategy/${values.Strategy}/`,
            // Keeps the UTC offset, so that the server knows the runner's own day
            date: log.date.format(),
          });
        } catch (error) {
          message.error(error.message);
          unsaved.push(log);
        }
      }
    }
    form.setFieldsValue({ logs: unsaved });
    setLogForm(
      unsaved.map((log) => ({ date: log.date.format("YYYY-MM-DD") }))
    );
    updateStates();
  };

  const [loadings, setLoadings] = React.useState([]);

  const handleDelete = async (log_id) => {
    const setLoading = (loading) =>
      setLoadings((prevLoadings) => {
        const newLoadings = [...prevLoadings];
        newLoadings[log_id] = loading;
        return newLoadings;
      });

    setLoading(true);
    try {
      await request(`api/log/${log_id}/`, "DELETE");
    } catch (error) {
      message.error(error.message);
    }
    setLoading(false);
    updateStates();
  };

  return (
    <>
      <Divider orientation="left">
        <Title level={3}>New Log</Title>
      </Divider>
      <Form
        form={form}
        layout="horizontal"
        size="small"
        onFinish={onFinish}
        onValuesChange={onValuesChange}
        autoComplete="off"
      >
        <List
          header={
            <>
              <Divider orientation="left" className="pb-1 mb-0">
                <Form.Item
                  label="Strat"
                  name="Strategy"
                  rules={[{ required: true, message: "Required" }]}
                  className="py-0 my-0 pe-5"
                >
                  <Select
                    disabled={!strategies.length === 0}
                    style={{ width: 150 }}
                    onChange={handleStratChange}
                  >
                    {strategies.map((strategy) => (
                      <Option key={strategy.id} value={strategy.id}>
                        {strategy.name}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Divider>
              {activeStrat !== null ? (
                <div className="text-muted" style={{ fontSize: 12.5 }}>
                  {strategies.map((strat) =>
                    strat.id === activeStrat
                      ? "Description: " + strat.description
                      : null
                  )}
                </div>
              ) : null}
            </>
          }
          footer={
            <>
              <Form.List name="logs">
                {(fields, { add, remove }) => (
                  <>
                    {fields.map((field, index) => (
                      <Space
                        key={field.key}
                        className="d-flex flex-row align-items-center justify-content-between py-1 my-1"
                      >
                        <div className="d-flex flex-row flex-wrap flex-lg-nowrap align-items-center justify-content-start">
                          <Form.Item
                            {...field}
                            key={[field.name, "date"]}
                            name={[field.name, "date"]}
                            label="Date"
                            rules={[
                              {
                                type: "object",
                                required: true,
                                message: "Required",
                              },
                            ]}
                            help={
                              logDateStatus.length - 1 >= index
                                ? "errorMsg" in logDateStatus[index]
                                  ? logDateStatus[index].errorMsg
                                  : null
                                : null
                            }
                            validateStatus={
                              logDateStatus.length - 1 >= index
                                ? "validateStatus" in logDateStatus[index]
                                  ? logDateStatus[index].validateStatus
                                  : null
                                : null
                            }
                            className="py-0 my-1 me-1"
                          >
                            <DatePicker size="small" />
                          </Form.Item>

                          <Form.Item label="Record" className="py-0 my-1 me-1">
                            <Input.Group
                              compact
                              style={{ width: 210 }}
                              className="py-0 my-0"
                            >
                              <Form.Item
                                {...field}
                                noStyle
                                key={[field.name, "duration"]}
                                label="Duration"
                                name={[field.name, "duration"]}
                                rules={[
                                  { required: true, message: "Required" },
                                ]}
                                className="py-0 my-0"
                              >
                                <InputNumber
                                  min={1}
                                  addonAfter="mins"
                                  style={{ width: "50%" }}
                                />
                              </Form.Item>

                              <Form.Item
                                {...field}
                                noStyle
                                key={[field.name, "distance"]}
                                label="Distance"
                                name={[field.name, "distance"]}
                                rules={[{ required: true, message: "" }]}
                                className="py-0 my-0"
                              >
                                <InputNumber
                                  min={1}
                                  addonAfter="m"
                                  style={{ width: "50%" }}
                                />
                              </Form.Item>
                            </Input.Group>
                          </Form.Item>

                          <Form.Item
                            {...field}
                            key={[field.name, "note"]}
                            label="Note"
                            name={[field.name, "note"]}
                            className="py-0 my-1 me-1"
                          >
                            <Input />
                          </Form.Item>
                        </div>
                        <MinusCircleOutlined
                          className="py-0 my-0 pb-2"
                          onClick={() => remove(field.name)}
                        />
                      </Space>
                    ))}

                    <Form.Item className="">
                      <Button
                        type="dashed"
                        className="d-flex justify-content-center mt-3"
                        onClick={() => add()}
                        block
                      >
                        <PlusOutlined className="pt-1" /> Add Log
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
          dataSource={logs}
          renderItem={(item) => (
            <List.Item
              key={item.id}
              className="d-flex flex-nowrap align-items-center justify-content-between"
            >
              {item.length !== 0 ? (
                <>
                  <div className="d-flex flex-wrap align-items-center justify-content-between">
                    <Tag color="blue" style={{ fontSize: 12 }}>
                      {localDay(item.date)}
                    </Tag>
                    <Typography.Text style={{ fontSize: 12 }}>
                      Completed {item.distance}m in {item.duration}mins.
                    </Typography.Text>
                  </div>
                  <div
                    className="text-muted text-truncate"
                    style={{ fontSize: 12 }}
                  >
                    {item.note ? "Note: " + item.note : null}
                  </div>
                  <Popconfirm
                    title="Delete this log?"
                    description="Its laps are deleted too."
                    okText="Delete"
                    onConfirm={() => {
                      handleDelete(item.id);
                    }}
                  >
                    <Button
                      danger
                      id={item.id}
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
        {strategies.length === 0 ? <Empty /> : null}
      </Form>
    </>
  );
}

export default LogCreate;
