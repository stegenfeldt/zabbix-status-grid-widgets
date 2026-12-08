<?php

(new CWidgetView($data))
	->addItem((new CDiv())->addClass('sg-root'))
	->setVar('hosts', $data['hosts'])
	->setVar('settings', $data['settings'])
	->setVar('source_truncated', $data['source_truncated'])
	->show();
