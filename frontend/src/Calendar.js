import React from 'react';
import { Badge, Calendar } from 'antd';
import { localDay } from './dates';

function MyCalendar({ logs }) {
  const getListData = (value) => {
    const day = value.format('YYYY-MM-DD');
    return logs
      .filter((log) => localDay(log.date) === day)
      .map((log) => ({ type: 'success', content: `${log.distance}m in ${log.duration}mins` }));
  };

  const dateCellRender = (value) => {
    const listData = getListData(value);
    return (
      <ul className="events">
        {listData.map((item) => (
          <li key={item.content}>
            <Badge status={item.type} text={item.content} />
          </li>
        ))}
      </ul>
    );
  };

  return <Calendar dateCellRender={dateCellRender} />;
};

export default MyCalendar;